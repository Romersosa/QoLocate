# QoLocate Admin Panel

React + TypeScript + Vite admin panel for QoLocate. Talks to the FastAPI backend
under `/api/v1/admin/*`.

## UI stack

- **[shadcn/ui](https://ui.shadcn.com)** (new-york style, slate base) — vendored
  into `src/components/ui/`. These files are owned by this repo: edit them
  directly, don't wrap them.
- **Tailwind CSS v4** — CSS-first config. Theme tokens live at the top of
  `src/index.css`; there is no `tailwind.config.js`.
- **lucide-react** icons, **sonner** toasts, **react-hook-form + zod** forms,
  **recharts** charts.

Anything shadcn doesn't ship a primitive for is plain Tailwind — see
`src/components/common/` for the shared pieces built that way:

| Component        | Replaces                                             |
| ---------------- | ---------------------------------------------------- |
| `DataTable`      | antd `<Table>` — columns, loading skeletons, empty state |
| `Pagination`     | antd table pagination (server- and client-side)       |
| `ConfirmDialog`  | antd `<Popconfirm>` (shadcn `AlertDialog` underneath) |
| `ToneBadge`      | antd `<Tag color="…">` colour scale                   |
| `PageHeader`     | page title + action row                               |
| `PageSpinner`    | antd `<Spin>`                                         |

To add another shadcn component:

```bash
npx shadcn@latest add <component>
```

## Scripts

```bash
npm run dev      # dev server
npm run build    # tsc -b && vite build
npm run lint     # eslint
```

## Environment

`.env` — `VITE_API_URL`, defaults to `http://localhost:8000/api/v1`.
