import { render } from '@testing-library/react'
import { RouterProvider, createMemoryRouter } from 'react-router-dom'
import { routes } from '../routes'
import ThemeProvider from '../shared/ThemeProvider'

/** 和 main.tsx 一样：整套路由包在真实的 ThemeProvider 里 */
export function renderRoutes(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const result = render(
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>,
  )
  return { router, ...result }
}
