# 验证脚本

三个脚本都用 Vite 加载真实的模型/界面代码，不需要浏览器。

- `verify.mjs`：证书区间是否包含细网格真值；加大预算是否只收窄；积分时段的证书是否包含隐藏真值；「逐时最坏」为何不能冒充共享倾斜积分；增益是否影响权重。
- `paint-check.mjs`：以记录型 2D context 重放星图绘制，检查山脊不确定带、指向标记与点击反解是否与同一场景一致。
- `ui-check.mjs`：在 jsdom 中挂载整个界面，执行积分、扩大预算、点击被遮挡时段、改变增益等真实交互并断言显示结论。

```sh
npm run verify && npm run verify:paint && npm run verify:ui
```
