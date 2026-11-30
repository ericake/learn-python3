# wendy's world

家庭双人学习打卡 + 小游戏积分 H5 站（Wendy 和爸爸两个账号，同一设备切换）。

- 奖杯（即时奖励）：游戏里每答对一题 / 填对一格就给
- 星星（阶段奖励）：完成打卡任务、每 10 道口算、每 5 道错题、数独通关、反义词配对
- 当天游戏得分 = 奖杯 + 星星 × 5，打卡页日历据此显示得分王：👑 Wendy / 👨 爸爸 / 🏆 并列 / 🙁 都是 0

## 页面

| 页面 | 内容 |
| --- | --- |
| `index.html` | 账号卡、今日待办、5 个游戏入口、最近动态 |
| `checkin.html` | 今天（打卡、5 秒内可撤销、家长确认）/ 日历 / 家长（PIN 或算术题验证） |
| `kousuan.html` | 口算：30 题一轮，9 档，错题进错题本 |
| `sudoku.html` | 数独：6×6 / 8×8 / 9×9，三种难度，双人对比 |
| `errbook.html` | 错题本：看图选音节，间隔复习 |
| `antonyms.html` | 反义词配对，分关推进 |
| `listening.html` | 磨耳朵：听句子选 A / B |

## 运行

```
pip install flask
python3 app.py
```

打开 http://127.0.0.1:8000/ 。端口被占用时可用 `PORT=8080 python3 app.py` 换一个。默认家长密码 `1234`，可在 家长 › 设置 修改。

数据保存在浏览器 localStorage。`app.py` 只提供两个可选接口：

- `GET/POST /activities`：各游戏每完成一批就上报，首页「最近动态」和日历「当天动态」读这里
- `GET/PUT /sync?family=家庭码`：在 家长 › 设置 填同一个家庭码即可在多台设备间同步

服务器数据写在 `data/`（可用环境变量 `WENDY_DATA` 改位置）。直接双击打开 `www/index.html` 也能离线使用，只是没有云同步。

## 部署到 VPS（http://服务器IP/v1/）

在自己的电脑上（有 SSH key 的那台）运行一行命令，服务器会自己从 GitHub 下载代码、安装 nginx + gunicorn、注册 systemd 服务，并把站点挂在 `/v1/`：

```
curl -fsSL https://raw.githubusercontent.com/ericake/learn-python3/claude/brave-brown-a8nhgj/samples/web/wendy/deploy/setup-server.sh | ssh root@167.172.70.169 bash
```

再运行一次就是更新；保存的数据在服务器 `/opt/wendy/data`，不会被覆盖。
