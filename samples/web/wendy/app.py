#!/usr/bin/env python3
# -*- coding: utf-8 -*-

'''
wendy's world: a family check-in + mini games H5 site.

The pages in www/ keep everything in localStorage; this app only adds
  GET  /activities   recent activity feed (?limit=10&date=YYYY-MM-DD&family=)
  POST /activities   report one finished game batch
  GET  /sync         download a family's saved state (?family=code)
  PUT  /sync         upload a family's saved state

Run:  python3 app.py   then open http://127.0.0.1:5000/
'''

import json, os, re, threading, time

from flask import Flask, abort, jsonify, request, send_from_directory

BASE = os.path.dirname(os.path.abspath(__file__))
WWW = os.path.join(BASE, 'www')
DATA = os.environ.get('WENDY_DATA', os.path.join(BASE, 'data'))
ACTIVITIES = os.path.join(DATA, 'activities.json')
MAX_ACTIVITIES = 2000
MAX_STATE_BYTES = 2 * 1024 * 1024
FAMILY_RE = re.compile(r'^[A-Za-z0-9_-]{1,32}$')
DATE_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')
GAMES = {'kousuan', 'sudoku', 'errbook', 'antonyms', 'listening'}
ACCOUNTS = {'wendy', 'eric'}

app = Flask(__name__, static_folder=None)
lock = threading.Lock()

def read_json(path, default):
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return default

def write_json(path, obj):
    os.makedirs(DATA, exist_ok=True)
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False)
    os.replace(tmp, path)

def family_arg():
    family = request.args.get('family', '')
    if family and not FAMILY_RE.match(family):
        abort(400, 'bad family code')
    return family

@app.route('/')
def index():
    return send_from_directory(WWW, 'index.html')

@app.route('/<path:name>')
def static_file(name):
    return send_from_directory(WWW, name)

@app.route('/activities', methods=['GET'])
def list_activities():
    family = family_arg()
    date = request.args.get('date', '')
    try:
        limit = max(1, min(int(request.args.get('limit', 10)), 200))
    except ValueError:
        limit = 10
    with lock:
        items = read_json(ACTIVITIES, [])
    items = [a for a in items if a.get('family', '') == family and (not date or a.get('date') == date)]
    items.sort(key=lambda a: a.get('ts', 0), reverse=True)
    return jsonify(items=items[:limit])

@app.route('/activities', methods=['POST'])
def add_activity():
    a = request.get_json(silent=True) or {}
    family = str(a.get('family', ''))
    if family and not FAMILY_RE.match(family):
        abort(400, 'bad family code')
    if a.get('acct') not in ACCOUNTS or a.get('game') not in GAMES or not DATE_RE.match(str(a.get('date', ''))):
        abort(400, 'bad activity')
    item = {
        'id': str(a.get('id', ''))[:40] or '%x' % int(time.time() * 1000),
        'ts': int(a.get('ts') or time.time() * 1000),
        'date': a['date'],
        'family': family,
        'acct': a['acct'],
        'game': a['game'],
        'text': str(a.get('text', ''))[:80],
        'stars': max(0, min(int(a.get('stars') or 0), 100)),
        'trophies': max(0, min(int(a.get('trophies') or 0), 1000)),
    }
    with lock:
        items = read_json(ACTIVITIES, [])
        if not any(x.get('id') == item['id'] for x in items):
            items.append(item)
            items = items[-MAX_ACTIVITIES:]
            write_json(ACTIVITIES, items)
    return jsonify(ok=True, item=item), 201

def state_path(family):
    return os.path.join(DATA, 'state-%s.json' % family)

@app.route('/sync', methods=['GET'])
def get_state():
    family = family_arg()
    if not family:
        abort(400, 'family code required')
    with lock:
        return jsonify(read_json(state_path(family), {'updatedAt': 0, 'data': None}))

@app.route('/sync', methods=['PUT'])
def put_state():
    family = family_arg()
    if not family:
        abort(400, 'family code required')
    if request.content_length and request.content_length > MAX_STATE_BYTES:
        abort(413)
    body = request.get_json(silent=True) or {}
    if not isinstance(body.get('data'), dict):
        abort(400, 'bad state')
    updated = int(body.get('updatedAt') or 0)
    with lock:
        current = read_json(state_path(family), {'updatedAt': 0})
        if updated < current.get('updatedAt', 0):
            # someone else saved newer data; the client pulls it on next load
            return jsonify(ok=False, updatedAt=current.get('updatedAt', 0)), 409
        write_json(state_path(family), {'updatedAt': updated, 'data': body['data']})
    return jsonify(ok=True, updatedAt=updated)

if __name__ == '__main__':
    app.run(host=os.environ.get('HOST', '127.0.0.1'), port=int(os.environ.get('PORT', 5000)))
