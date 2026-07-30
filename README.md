# Project Dashboard

一个通过 Mac 提供数据、供 iPad 和桌面浏览器查看的只读项目与 Todo 看板。扫描器优先读取 ProjectManagement 注册项目的 `project.json`、`project-state.json` 及显式 capability；尚未迁移的项目继续从 `Overview.md` 读取。

## 配置

```bash
npm install
cp .env.example .env.local
```

编辑 `.env.local`：

```env
PROJECTS_ROOT=/Users/your-name/path/to/projects
HOST=100.x.x.x
PORT=3000
```

- `PROJECTS_ROOT` 必须是绝对路径。
- `HOST` 建议填写 Mac 的 Tailscale IPv4 地址，使服务只监听 Tailnet 接口。
- 若只需 Mac 本机访问，可使用 `HOST=127.0.0.1`。

## 启动

开发模式：

```bash
npm run dev
```

生产模式：

```bash
npm run build
npm run start
```

在 iPad Safari 打开 `http://<Mac的Tailscale-IP>:3000`。页面首次加载时读取一次项目；Mac 上的 Markdown 发生变化后，点击右上角刷新按钮获取最新数据。

## 验证

```bash
npm run typecheck
npm test
npm run test:integration
npm run build
```

`test:integration` 默认使用相邻的 `../ProjectManagement`，也可设置 `PROJECT_MANAGEMENT_ROOT`。它在临时目录中验证 project-init、research migration、Dashboard build、daily-report preview/apply、审计日志、幂等性、doctor/reconcile 和最终 `ProjectSnapshot`，结束后删除临时 fixture。

服务不会修改项目文件或持久化快照。它在每次扫描时构造 `schemaVersion: "1"` 的运行时 `ProjectSnapshot`；无效 manifest 会产生 warning 并回退到同目录的 legacy Overview。扫描器忽略隐藏目录、`.git`、`node_modules`、`dist` 和符号链接。

结构化项目的进度统一聚合 tasks、milestones、next steps 和 blockers。`done` 项与已解决 blocker 计为完成；`cancelled`、`superseded`、`archived` 项不进入分母。卡片上的百分比与完成数使用同一口径，因此仍有开放里程碑或下一步时不会仅因 tasks 全部完成而显示 100%。

同一项可执行工作不应同时以 task 和同义 next-step 保持活动，否则会被分别计入进度。将 next-step 提升为 task 时，应在同一 DailyUpdate 中把原 next-step 标记为 `superseded`。

结构化项目只索引 `project.json` 中显式登记的 Dashboard HTML，不递归暴露 workspace。一个项目可登记 primary 与 related workspaces，research 和 Dashboard 按 `workspaceId` 读取；API 只返回 workspace ID、kind 和 primary 标记，不返回绝对路径。标记为 `primary` 的 Dashboard 默认选中；外层主题与支持 `project-dashboard:set-theme` / `project-dashboard:theme-change` 协议的 iframe 双向同步，并校验消息来源。

对于 legacy 项目，在核心信息表中使用 `项目目录` 登记源码或产物目录，即可在项目详情的 HTML 页签中搜索和预览该目录下的 `.html`/`.htm` 文件：

```markdown
| 项目目录 | `/absolute/path/to/project` |
```

多个目录使用 `<br>` 分隔。HTML 扫描会跳过依赖、固件镜像和大型第三方源码目录，并最多返回 500 个文件。浏览器只能通过只读项目文件路由访问登记目录内的常见 Web 资源；隐藏文件、路径穿越和其他文件类型会被拒绝。HTML 在受限 iframe 中运行。

每个 `Overview.md` 应包含唯一且稳定的 `项目 ID`。扫描器优先使用该字段识别项目，因此移动或重命名目录不会改变项目身份；缺失时才回退到相对路径，重复时会返回警告。用 `版本基线`（如 `main@abcdef0`）和 `版本核对日期` 记录 Overview 对应的源码版本；这些信息会显示在项目卡和详情页。`项目状态` 为 `Paused` 或 `Archived` 时，项目会从 Todo、活跃统计和近期里程碑中排除，并保留在“已结束”视图中。首页 Todo 区域可折叠，折叠状态保存在当前浏览器中。
