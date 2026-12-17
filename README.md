# FoleyStage PRD

FoleyStage（幕声）高保真交互原型与设计实验仓，基于 **Vue 3.5 + Rsbuild 2 + TypeScript 6 + Pinia 4 + Vue Router 5 + SCSS** 构建，不引入第三方 UI 框架，与主仓 `FoleyStage/apps/renderer` 保持同构规范，原型组件定稿后可直接平移至主仓。

## 常用命令

```bash
pnpm install        # 安装依赖
pnpm dev            # 启动本地开发服务（默认端口 4177，可用 PORT 覆盖）
pnpm build          # 生产构建（输出相对路径 dist/，可直接部署 GitHub Pages）
pnpm preview        # 预览生产构建产物
pnpm typecheck      # vue-tsc 类型检查
pnpm lint           # ESLint 检查
pnpm test           # 运行 Rstest 单元测试
pnpm format:check   # Prettier 格式校验
```
