# 在播 Brand Guide

## 1. 品牌定位

「在播」是一个 lo-fi 自律直播工作室。

用户不是在真正面向大众开播，而是在扮演一个安静、专注、持续在线的直播角色：坐在自己的房间里学习、写作、编程、画画，旁边有一群观众轻轻看着、提醒、吐槽、陪伴。

它的核心不是直播热闹，而是“有人在场，所以我更愿意坚持”。

品牌一句话：

> 开一间只属于你的 lo-fi 直播间，把今天的事慢慢做完。

## 2. 品牌人格

### 应该像

- 深夜书桌旁的场控
- 安静但有存在感的陪伴者
- 有点慵懒、有点认真
- 会轻轻提醒你别跑题
- 像 lo-fi 学习电台一样稳定

### 不应该像

- 低俗直播平台
- 强惩罚打卡软件
- 厚重 AI 控制台
- 赛博朋克效率工具
- 过度商业化 SaaS 后台
- 直接复制 Lofi Girl 的角色或画面

## 3. 世界观

用户是“在播”的主角。

每次开播，用户进入一个虚拟直播间：

- 房间灯光是暖的
- 桌面是安静的
- 弹幕从角落慢慢滚过
- 在线人数像背景噪音一样变化
- 观众会根据用户当前画面反应
- 完成一场直播后，房间和粉丝一起成长

这不是“假装很火”，而是“给自己一个被看见的场”。

## 4. 关键词

情绪关键词：

- 安静
- 陪伴
- 深夜
- 专注
- 温和压力
- 慢慢完成
- 有人在场

视觉关键词：

- lo-fi
- cozy room
- warm desk
- soft shadow
- muted color
- illustrated workspace
- gentle broadcast

## 5. 命名与文案规范

产品名：在播

英文辅助名：

- ZaiBo
- ZaiBo Room

UI 文案要像直播间，但保持温和。

推荐：

- 开播计划
- 主播档案
- 观众人群
- 房间预览
- 开播检查
- 弹幕通道
- 本场复盘
- 今晚的观众
- 代表弹幕
- 再开一场

避免：

- AI 截屏
- 模型分析
- 假观众
- 虚拟人气
- 大模型
- 生产力黑客
- 强制监督

## 6. 视觉方向

整体方向：

lo-fi study room + creator dashboard。

不是纯后台，也不是纯插画。界面应像一个有插画氛围的直播控制台：

- 左侧像房间里的控制面板
- 中间像书桌和直播预览
- 右侧像开播前的小检查表
- 直播小窗像桌面角落的弹幕窗

## 7. 色彩系统

### 主色：深夜蓝

```text
#24324A
```

用于：
- 主导航
- 标题
- 预览画布
- 稳定的产品基调

### 辅助色：台灯黄

```text
#F2C879
```

用于：
- 当前状态
- 温暖高亮
- 重点信息

### 辅助色：薄荷绿

```text
#88C9B9
```

用于：
- 正向反馈
- 赞
- 连接成功

### 辅助色：暮色粉

```text
#D98AA7
```

用于：
- 踩
- 轻微负反馈
- 弹幕情绪

### 中性色

```text
背景: #F3EEE7
面板: #FFF9F0
浅面: #F8EFE4
文字: #24324A
次级文字: #7D746A
边框: #E2D6C7
```

## 8. 字体

保持系统字体，不使用过度手写字体。

```css
Inter, "SF Pro Display", "Segoe UI", Arial, sans-serif
```

可以通过更柔和的字重、较大的行高、暖色背景来建立 lo-fi 感，而不是靠花哨字体。

## 9. Logo 方向

Logo 要表达：

- 开播
- 房间
- 观看感
- lo-fi 电台

建议图形：

- 圆角房间窗口
- 小播放键
- 台灯光晕
- 直播状态点
- “在播”中文 wordmark

避免：

- 直接使用女孩戴耳机写字的形象
- 模仿 Lofi Girl 的角色、发型、姿势、构图
- 礼物、打赏、皇冠、火焰
- 强 AI 符号

## 10. 图片与美术方向

需要的美术资产：

1. 横版 logo
2. 应用图标
3. 主背景：lo-fi 房间 / 书桌氛围
4. 细纹理：纸感 / 暖光噪点
5. 房间预览空态
6. 复盘页背景
7. 分享卡背景

### 插画风格

- 2D digital illustration
- soft grain
- warm desk lamp
- evening window
- cozy room
- muted palette
- clean shapes

### 不允许

- 复制 Lofi Girl 角色
- 出现特定 IP 风格
- 过度动漫化
- 人物成为唯一焦点
- 文字嵌入背景图
- 复杂低俗直播元素

## 11. UI 语言

界面结构仍然要高效，但外观更像“开播房间”。

设置窗口：

```text
顶部：在播品牌 + 保存配置
左侧：房间控制页签
中间：当前设置内容
右侧：开播检查
```

直播小窗：

```text
顶部：LIVE + 在线人数
中部：标题 + 时长
数据：赞 / 踩
主体：弹幕流
```

视觉规范：

- 圆角可以更柔和：12-18px
- 阴影更像纸张浮起
- 背景偏暖
- 导航深夜蓝
- 当前项用台灯黄
- 面板像便签/纸张，而不是 SaaS 卡片

## 12. 图片生成 Prompt

### 主背景

```text
Use case: illustration-story
Asset type: application background
Primary request: A cozy lo-fi study room background for a self-discipline livestream workspace app named "在播".
Style/medium: original 2D digital illustration, soft grain, warm evening light, cozy desk, subtle broadcast atmosphere
Composition/framing: wide 16:9 background, desk and window atmosphere, large calm areas suitable behind UI panels
Color palette: warm beige, muted navy, lamp yellow, soft teal, dusk pink
Constraints: no text, no logos, no recognizable existing characters, no direct imitation of Lofi Girl, no UI frames
Avoid: anime character copying, cyberpunk, neon, clutter, streamer gift icons, AI robot imagery
```

### 应用图标

```text
Use case: logo-brand
Asset type: desktop app icon
Primary request: An app icon for "在播", combining a cozy room window, a play button, and a small live status dot.
Style/medium: clean vector-like app icon rendered as high-resolution PNG
Composition/framing: rounded square icon, centered symbol, readable at 32px
Color palette: muted navy, lamp yellow, teal accent
Constraints: no text, no characters, no platform imitation
Avoid: microphone cliché, crowns, gifts, neon, anime character
```

### 横版 Logo

```text
Use case: logo-brand
Asset type: horizontal logo
Primary request: A horizontal Chinese logo for "在播", a cozy self-discipline livestream room.
Style/medium: clean vector-like brand logo rendered as high-resolution PNG
Composition/framing: left symbol of a room window/play/live dot, right Chinese wordmark "在播"
Color palette: muted navy, lamp yellow, teal
Text: "在播"
Constraints: readable, mature, warm, no IP imitation
Avoid: cheap livestream style, AI symbols, cyberpunk, anime character
```

### 房间预览空态

```text
Use case: productivity-visual
Asset type: in-app preview placeholder
Primary request: A cozy empty livestream room preview, waiting for the user to choose a screen source.
Style/medium: soft 2D product illustration
Composition/framing: 16:9, dark desk monitor glow, subtle play/live symbol, no text
Color palette: muted navy, warm lamp yellow, soft teal
Constraints: no text, no UI screenshot, no people, no platform logos
Avoid: OBS logo, Bilibili logo, anime character, neon
```

## 13. 品牌判断标准

所有设计要满足：

- 像一个可以每天打开的房间
- 有直播感，但不吵
- 有自律感，但不压迫
- 有 lo-fi 氛围，但不侵权
- 能承载长期养成，而不是一次性 demo

