# 步调 Pacer · 微信小程序

温和不制造焦虑的健身搭子小程序，基于共享核心引擎与星露谷像素风格搭子形象，支持微信/账号云端同步与训练中主动/被动 AI 教练伴随。

## 目录结构

- `packages/core/`：领域核心（运动记录、搭子成长、体态轮廓、周回顾、AI 教练、云同步合并）
- `scripts/`：核心同步脚本（`sync-mini.cjs`、`sync-all.cjs`）与自动化验证（`verify-mini.cjs`）
- `miniprogram/`：微信小程序源码（开启 `lazyCodeLoading: "requiredComponents"` 与 `componentPlaceholder` 用时注入）

## 校验命令

```bash
npm run sync:mini
npm run check:sync
npm run check:mini
```
