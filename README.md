# Truman / 在播

在播是一个 Electron 桌面应用，用 lo-fi 自律直播间的形式帮助用户进入学习、写作、编程和创作状态。

## 功能

- macOS / Windows 桌面端架构
- 开播计划、主播档案、观众人群、连接设置、画面预览
- 观众画像提示词库：创建、删除、导入、导出、多选
- Ark Responses 接入
- 真实屏幕源选择
- 定时读取画面并生成直播间互动
- 弹幕队列延迟释放，避免一次性刷屏
- 每条弹幕包含时间和用户名
- 在线人数、赞、踩、涨粉/掉粉计算
- 直播中置顶小窗
- 直播结束复盘窗口
- 本地保存主播资料、设置和历史直播记录

## 品牌

产品名：在播

品牌方向：lo-fi 自律直播工作室。用户像一个安静开播的学习/创作角色，在自己的房间里被观众陪伴和监督。

品牌文档见：

```text
BRAND_GUIDE.md
```

## AI / 互动服务

默认接口：

```text
https://ark.cn-beijing.volces.com/api/v3/responses
```

默认模型：

```text
doubao-seed-2-0-mini-260428
```

服务密钥需要在开播设置窗口填写。应用会优先使用 Electron `safeStorage` 保存到本机安全存储；如果系统不支持，会降级为本机应用数据目录内保存。

不要把服务密钥写进源码或打包文件。

## 开发运行

```bash
npm install
npm run desktop
```

## 构建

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

