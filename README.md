# LivePersona AI

LivePersona AI 是一个 Electron 桌面应用，用 AI 模拟真实直播后台体验。

## 当前功能

- macOS / Windows 桌面端架构
- 开播设置窗口
- 直播目标、类型、时长配置
- 直播间人群画像配置
- Ark Responses API 接入
- 真实屏幕源选择
- 定时截屏并发送多模态 AI 分析
- 根据 AI 分析生成弹幕
- 根据标题匹配度、画面活跃度、粉丝数和观众画像计算在线人数
- 点击开始直播后关闭设置窗口
- 打开置顶直播小窗
- 小窗滚动显示弹幕和当前在线人数
- 小窗可切换紧凑尺寸
- 小窗可结束直播
- 结束后打开复盘窗口
- 复盘显示平均在线、峰值在线、弹幕数、涨粉/掉粉和 AI 总结
- 本地保存主播资料、设置和历史直播记录

## AI 配置

默认接口：

```text
https://ark.cn-beijing.volces.com/api/v3/responses
```

默认模型：

```text
doubao-seed-2-0-mini-260428
```

API Key 需要在开播设置窗口填写。应用会优先使用 Electron `safeStorage` 保存到本机安全存储；如果系统不支持，会降级为本机应用数据目录内保存。

不要把 API Key 写进源码或打包文件。

## 开发运行

```bash
npm install
npm run desktop
```

## 构建渲染层

```bash
npm run build
```

## 打包

Windows:

```bash
npm run package:win
```

macOS:

```bash
npm run package:mac
```

## 权限

应用需要系统屏幕录制/截屏权限。Windows 通常可直接截屏；macOS 需要在系统设置里授权屏幕录制权限。

## 产品原则

应用不会使用占位弹幕或假 AI 分析。没有配置 API Key、AI 请求失败或屏幕截取失败时，直播小窗会展示错误状态，直播数据不会伪造。
