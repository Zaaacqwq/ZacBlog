// 设计变量最先加载：前台、登录页和后台都依赖它，直接打开 /admin/login 也有完整的颜色和字体
import './shared/tokens.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider, createBrowserRouter } from 'react-router-dom'
import { routes } from './routes'
import ThemeProvider from './shared/ThemeProvider'
import './shared/theme.css'

const router = createBrowserRouter(routes)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  </StrictMode>,
)
