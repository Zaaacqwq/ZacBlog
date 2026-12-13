import { fireEvent, screen, waitFor } from '@testing-library/react'
import { clearToken, getToken, setToken } from '../../shared/token'
import { mockApi, renderAt, route, setLanguage, type Call } from './helpers'
import { PRELOAD_TIMEOUT, preloadAdminRoutes } from '../../test/preloadAdmin'

beforeAll(preloadAdminRoutes, PRELOAD_TIMEOUT)

let calls: Call[]
let passwordResponse: { status?: number; msg?: string } = {}

beforeEach(() => {
  setToken('test-only-token')
  setLanguage('zh')
  passwordResponse = {}
  calls = mockApi((c) => {
    if (route(c) === 'GET /api/admin/me') return { data: { username: 'admin', nickname: 'Zac', avatarUrl: null } }
    if (route(c) === 'PUT /api/admin/profile/password') return { data: null, ...passwordResponse }
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  clearToken()
})

async function fill(oldPassword: string, newPassword: string, confirm: string) {
  fireEvent.change(await screen.findByPlaceholderText('请输入旧密码'), { target: { value: oldPassword } })
  fireEvent.change(screen.getByPlaceholderText('请输入新密码'), { target: { value: newPassword } })
  fireEvent.change(screen.getByPlaceholderText('请确认新密码'), { target: { value: confirm } })
  fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
}

const putCalls = () => calls.filter((c) => route(c) === 'PUT /api/admin/profile/password')

describe('change password', () => {
  it('only offers the password form', async () => {
    renderAt('/admin/profile')
    expect(await screen.findByText('修改密码')).toBeInTheDocument()
    expect(document.querySelectorAll('.app-container input')).toHaveLength(3)
    // 个人中心不在侧栏菜单里，不能高亮任何菜单项
    expect(document.querySelector('.ant-menu-item-selected')).toBeNull()
  })

  it('requires all fields', async () => {
    renderAt('/admin/profile')
    await screen.findByText('修改密码')
    fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
    expect(await screen.findByText('旧密码不能为空')).toBeInTheDocument()
    expect(await screen.findByText('新密码不能为空')).toBeInTheDocument()
    expect(await screen.findByText('确认密码不能为空')).toBeInTheDocument()
    expect(putCalls()).toHaveLength(0)
  })

  it('rejects short, too long, same-as-old and mismatched passwords', async () => {
    renderAt('/admin/profile')
    await fill('old-pass', '12345', '12345')
    expect(await screen.findByText('长度在 6 到 64 个字符')).toBeInTheDocument()

    await fill('old-pass', '密'.repeat(25), '密'.repeat(25))
    expect(await screen.findByText('新密码太长（最多 72 字节）')).toBeInTheDocument()

    await fill('old-pass', 'old-pass', 'old-pass')
    expect(await screen.findByText('新密码不能与旧密码相同')).toBeInTheDocument()

    await fill('old-pass', 'new-pass-1', 'new-pass-2')
    expect(await screen.findByText('两次输入的密码不一致')).toBeInTheDocument()
    expect(putCalls()).toHaveLength(0)
  })

  it('submits a valid change', async () => {
    renderAt('/admin/profile')
    await fill('old-pass', 'new-pass-1', 'new-pass-1')
    await waitFor(() => expect(putCalls()[0]?.body).toEqual({ oldPassword: 'old-pass', newPassword: 'new-pass-1' }))
    expect(await screen.findByText('修改成功')).toBeInTheDocument()
  })

  it('shows a 400 from the server without logging out', async () => {
    passwordResponse = { status: 400, msg: '旧密码错误' }
    renderAt('/admin/profile')
    await fill('wrong-pass', 'new-pass-1', 'new-pass-1')
    expect(await screen.findByText('旧密码错误')).toBeInTheDocument()
    expect(getToken()).toBe('test-only-token')
  })

  it('in English shows the server message in English, and an unknown one unchanged (ZB-16)', async () => {
    setLanguage('en')
    passwordResponse = { status: 400, msg: '旧密码错误' }
    renderAt('/admin/profile')
    const fillEn = async (oldPassword: string) => {
      fireEvent.change(await screen.findByPlaceholderText('Enter your current password'), {
        target: { value: oldPassword },
      })
      fireEvent.change(screen.getByPlaceholderText('Enter a new password'), { target: { value: 'new-pass-1' } })
      fireEvent.change(screen.getByPlaceholderText('Enter the new password again'), { target: { value: 'new-pass-1' } })
      fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    }
    await fillEn('wrong-pass')
    expect(await screen.findByText('The current password is wrong.')).toBeInTheDocument()

    passwordResponse = { status: 400, msg: '一条服务器新加的提示' }
    await fillEn('wrong-pass-2')
    expect(await screen.findByText('一条服务器新加的提示')).toBeInTheDocument()
    expect(getToken()).toBe('test-only-token')
  })

  it('switches the validation messages in place, keeping what was typed (ZB-16)', async () => {
    renderAt('/admin/profile')
    const old = (await screen.findByPlaceholderText('请输入旧密码')) as HTMLInputElement
    fireEvent.change(old, { target: { value: 'old-pass' } })
    fireEvent.change(screen.getByPlaceholderText('请输入新密码'), { target: { value: '12345' } })
    fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
    expect(await screen.findByText('长度在 6 到 64 个字符')).toBeInTheDocument()
    expect(await screen.findByText('确认密码不能为空')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '切换到英文' }))
    expect(await screen.findByText('Must be 6 to 64 characters')).toBeInTheDocument()
    expect(await screen.findByText('Please confirm the new password')).toBeInTheDocument()
    // 旧提示在 jsdom 里停在离场动画上（没有动画结束事件），只确认它已经在离场
    expect(screen.getByText('长度在 6 到 64 个字符')).toHaveClass('ant-form-show-help-item-leave')
    // 没出错的字段不会冒出提示，输入还在
    expect(screen.queryByText('Current password is required')).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText('Enter your current password')).toBe(old)
    expect(old.value).toBe('old-pass')
    expect(putCalls()).toHaveLength(0)
  })
})
