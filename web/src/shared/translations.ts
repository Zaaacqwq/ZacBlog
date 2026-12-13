// 界面文案（中 / 英）：前台全部，加上后台的登录页（admin.login）；后台登录后的页面在 admin/i18n.ts。博主写的内容（文章、随笔、公告、About、评论）不是界面文案，不放这里、也不翻译。
// zh 和 en 都标注为 Messages：任一语言少一个 key（或多一个）都会让 tsc 报错。

export type Locale = 'zh' | 'en'

/** 评论提交失败时的几种情况，由 lib/errors.ts 按 HTTP 状态码映射，不展示服务器返回的 msg */
export type ErrorKey = 'invalid' | 'blocked' | 'notFound' | 'tooFrequent' | 'server' | 'failed' | 'network'

/** 后台登录页的文案。后台其余页面的文案在 admin/i18n.ts */
export interface LoginMessages {
  backToBlog: string
  /** Brand 下面那行小字 */
  brandSub: string
  title: string
  lead: string
  username: string
  password: string
  captcha: string
  usernameRequired: string
  passwordRequired: string
  captchaRequired: string
  captchaHint: string
  refreshCaptcha: string
  rememberMe: string
  submit: string
  submitting: string
  captchaNotLoaded: string
  captchaRenewed: string
  /** 错误提示和“验证码已换一张”之间的连接：中文补句号，英文补空格 */
  renewedJoin: (error: string) => string
  /** 登录页按 HTTP 状态码显示的错误（admin/loginErrors.ts），不展示服务器返回的 msg */
  errors: {
    badCaptcha: string
    badCredentials: string
    tooFrequent: (retryAfter: number | null) => string
    network: string
    failed: string
  }
}

export interface Messages {
  /** NavBar 上切换按钮显示的文字：要切到的那种语言 */
  languageToggle: string
  /** 切换按钮的 aria-label / title */
  switchLanguage: string
  /** 主题切换按钮的文案（按钮本身在 shared/ThemeToggle，后台不传时用中文默认值） */
  theme: { choice: { system: string; light: string; dark: string }; toggle: (current: string, next: string) => string }
  nav: {
    home: string
    notes: string
    messages: string
    about: string
    login: string
    tagline: string
    logoAlt: string
    mainNav: string
    mobileNav: string
    menu: string
    searchLabel: string
    searchPlaceholder: string
  }
  footer: { copyright: (year: number) => string }
  sidebar: {
    editor: string
    avatarAlt: string
    bio: string
    posts: string
    views: string
    portfolio: string
    aboutSite: string
    aboutSiteText: string
    latestNotice: string
    noticeLoading: string
    noNotice: string
    siteNumbers: string
    articles: string
    comments: string
    messages: string
  }
  pagination: {
    label: string
    total: (total: number) => string
    prev: string
    next: string
  }
  home: {
    heroSubtitle: string
    category: string
    tags: string
    recommend: string
    allPosts: string
    filterResults: string
    backToAll: string
    loadError: string
    empty: string
    pinned: string
  }
  notes: { loadError: string; empty: string }
  post: {
    loadError: string
    loading: string
    note: string
    post: string
    views: (views: number) => string
    attachments: string
  }
  about: { loadError: string }
  notFound: { title: string; body: string; backHome: string }
  comments: {
    title: string
    anonymous: string
    /** 评论没有昵称时显示的作者名 */
    anonymousName: string
    composerHint: string
    nickname: string
    nicknamePlaceholder: string
    email: string
    emailPlaceholder: string
    website: string
    websitePlaceholder: string
    content: string
    contentPlaceholder: string
    replyPlaceholder: (nickname: string) => string
    hint: string
    publish: string
    publishComment: string
    publishMessage: string
    publishing: string
    reply: string
    cancel: string
    required: string
    posted: string
    submitted: string
    empty: string
    loadError: string
    like: string
    unlike: string
    adminBadge: string
  }
  errors: Record<ErrorKey, string>
  admin: { login: LoginMessages }
}

const zh: Messages = {
  languageToggle: 'EN',
  switchLanguage: '切换到英文',
  theme: {
    choice: { system: '跟随系统', light: '浅色', dark: '深色' },
    toggle: (current, next) => `主题：${current}，点击切换为${next}`,
  },
  nav: {
    home: '首页',
    notes: '随笔',
    messages: '留言板',
    about: '关于',
    login: '登录',
    tagline: '笔记、作品与随笔',
    logoAlt: 'Zac Blog 标志',
    mainNav: '主导航',
    mobileNav: '移动端导航',
    menu: '菜单',
    searchLabel: '搜索文章',
    searchPlaceholder: '搜索文章',
  },
  footer: { copyright: (year) => `Copyright © 2023-${year} Zac。随笔、笔记与代码。` },
  sidebar: {
    editor: '作者',
    avatarAlt: 'Zac 的头像',
    bio: '写软件，记笔记，做些小实验。',
    posts: '文章',
    views: '阅读',
    portfolio: '作品集',
    aboutSite: '关于本站',
    aboutSiteText: '一个记录工程笔记、长文、实验和偶尔公开草稿的个人角落。',
    latestNotice: '最新公告',
    noticeLoading: '正在加载最新公告…',
    noNotice: '暂无公告。',
    siteNumbers: '站点数据',
    articles: '文章',
    comments: '评论',
    messages: '留言',
  },
  pagination: {
    label: '分页',
    total: (total) => `共 ${total} 条`,
    prev: '上一页',
    next: '下一页',
  },
  home: {
    heroSubtitle: '一个精心定制的个人博客',
    category: '分类',
    tags: '标签',
    recommend: '推荐阅读',
    allPosts: '全部文章',
    filterResults: '筛选结果',
    backToAll: '返回全部文章',
    loadError: '文章加载失败，请稍后刷新。',
    empty: '这里还没有文章。',
    pinned: '置顶',
  },
  notes: { loadError: '随笔加载失败，请稍后刷新。', empty: '还没有随笔。' },
  post: {
    loadError: '文章加载失败，请稍后刷新。',
    loading: '加载中…',
    note: '随笔',
    post: '文章',
    views: (views) => `${views} 次阅读`,
    attachments: '附件',
  },
  about: { loadError: '加载失败，请稍后刷新。' },
  notFound: {
    title: '页面不存在',
    body: '你要找的页面可能已经被移走，或者链接写错了。',
    backHome: '回到首页',
  },
  comments: {
    title: '评论',
    anonymous: '匿名访客',
    anonymousName: '匿名',
    composerHint: '说点什么吧：想法、随记或回复。',
    nickname: '昵称',
    nicknamePlaceholder: '昵称 *',
    email: '邮箱',
    emailPlaceholder: '邮箱 *（不会公开）',
    website: '网站',
    websitePlaceholder: '网站（选填）',
    content: '内容',
    contentPlaceholder: '写下你想说的话',
    replyPlaceholder: (nickname) => `回复 @${nickname}`,
    hint: '简洁易读就好。',
    publish: '发表',
    publishComment: '发表评论',
    publishMessage: '发表留言',
    publishing: '发表中…',
    reply: '回复',
    cancel: '取消',
    required: '昵称、邮箱和内容都要填写。',
    posted: '发表成功，谢谢！',
    submitted: '已提交。',
    empty: '还没有人说话，来坐沙发吧。',
    loadError: '评论加载失败，请稍后刷新。',
    like: '点赞',
    unlike: '取消点赞',
    adminBadge: '博主',
  },
  errors: {
    invalid: '提交失败，请检查填写的内容后重试。',
    blocked: '提交失败，请稍后再试或联系博主。',
    notFound: '文章不存在或已下线。',
    tooFrequent: '发得太频繁了，请稍后再试。',
    server: '服务器开小差了，请稍后再试。',
    failed: '提交失败，请稍后重试。',
    network: '网络异常，请稍后再试。',
  },
  admin: {
    login: {
      backToBlog: '回到博客',
      brandSub: '后台',
      title: '登录后台',
      lead: '只有博主能登录。读者不需要账号。',
      username: '账号',
      password: '密码',
      captcha: '验证码',
      usernameRequired: '请输入您的账号',
      passwordRequired: '请输入您的密码',
      captchaRequired: '请输入验证码',
      captchaHint: '看不清？点图换一张',
      refreshCaptcha: '换一张验证码',
      rememberMe: '记住我',
      submit: '登录',
      submitting: '登录中…',
      captchaNotLoaded: '验证码还没加载出来，请点验证码图片重试',
      captchaRenewed: '验证码已换一张。',
      renewedJoin: (error) => (/[。！？.!?]$/.test(error) ? '' : '。'),
      // 前四条和服务器（AuthService）及 admin/api.ts errorText 的原文一致
      errors: {
        badCaptcha: '验证码错误或已过期',
        badCredentials: '用户名或密码错误',
        tooFrequent: (s) => (s ? `操作太频繁，请 ${s} 秒后再试` : '操作太频繁，请稍后再试'),
        network: '网络错误，请稍后再试',
        failed: '登录失败，请稍后再试',
      },
    },
  },
}

const en: Messages = {
  languageToggle: '中',
  switchLanguage: 'Switch to Chinese',
  theme: {
    choice: { system: 'System', light: 'Light', dark: 'Dark' },
    toggle: (current, next) => `Theme: ${current}, click to switch to ${next}`,
  },
  nav: {
    home: 'Home',
    notes: 'Notes',
    messages: 'Comments',
    about: 'About',
    login: 'Login',
    tagline: 'notes, builds, and essays',
    logoAlt: 'Zac Blog logo',
    mainNav: 'Main navigation',
    mobileNav: 'Mobile navigation',
    menu: 'Menu',
    searchLabel: 'Search articles',
    searchPlaceholder: 'Search articles',
  },
  footer: { copyright: (year) => `Copyright © 2023-${year} Zac. Essays, notes, and code.` },
  sidebar: {
    editor: 'Editor',
    avatarAlt: "Zac's Avatar",
    bio: 'Building software, writing notes, shipping experiments.',
    posts: 'Posts',
    views: 'Views',
    portfolio: 'Portfolio',
    aboutSite: 'About This Site',
    aboutSiteText:
      'A personal corner for engineering notes, longer essays, experiments, and the occasional public draft.',
    latestNotice: 'Latest Notice',
    noticeLoading: 'Loading latest announcement…',
    noNotice: 'No notice yet.',
    siteNumbers: 'Site Numbers',
    articles: 'Articles',
    comments: 'Comments',
    messages: 'Messages',
  },
  pagination: {
    label: 'Pagination',
    total: (total) => `Total ${total}`,
    prev: 'Previous page',
    next: 'Next page',
  },
  home: {
    heroSubtitle: 'A beautiful, customized, personal blog',
    category: 'Category',
    tags: 'Tags',
    recommend: 'Latest Recommend',
    allPosts: 'All Blogs',
    filterResults: 'Results',
    backToAll: 'Back to all posts',
    loadError: "Couldn't load posts. Please refresh later.",
    empty: 'No posts here yet.',
    pinned: 'Pinned',
  },
  notes: { loadError: "Couldn't load notes. Please refresh later.", empty: 'No notes yet.' },
  post: {
    loadError: "Couldn't load this post. Please refresh later.",
    loading: 'Loading…',
    note: 'Note',
    post: 'Post',
    views: (views) => `${views} views`,
    attachments: 'Attachments',
  },
  about: { loadError: "Couldn't load this page. Please refresh later." },
  notFound: {
    title: 'Page not found',
    body: 'The page you are looking for may have moved, or the link is wrong.',
    backHome: 'Back to home',
  },
  comments: {
    title: 'Comments',
    anonymous: 'Anonymous User',
    anonymousName: 'Anonymous',
    composerHint: 'Share a thought, quick note, or reply.',
    nickname: 'Nickname',
    nicknamePlaceholder: 'Nickname *',
    email: 'Email',
    emailPlaceholder: 'Email * (never shown)',
    website: 'Website',
    websitePlaceholder: 'Website (optional)',
    content: 'Message',
    contentPlaceholder: 'Enter your message',
    replyPlaceholder: (nickname) => `Reply to @${nickname}`,
    hint: 'Keep it concise and readable.',
    publish: 'Publish',
    publishComment: 'Publish Comment',
    publishMessage: 'Publish Message',
    publishing: 'Publishing…',
    reply: 'Reply',
    cancel: 'Cancel',
    required: 'Nickname, email and message are all required.',
    posted: 'Posted. Thanks!',
    submitted: 'Submitted.',
    empty: 'No comments yet. Be the first!',
    loadError: "Couldn't load comments. Please refresh later.",
    like: 'Like',
    unlike: 'Unlike',
    adminBadge: 'Author',
  },
  errors: {
    invalid: "Couldn't post this. Please check what you entered and try again.",
    blocked: "Couldn't post this. Please try again later or contact the author.",
    notFound: 'This post does not exist or has been taken down.',
    tooFrequent: "You're posting too often. Please try again later.",
    server: 'Something went wrong on our side. Please try again later.',
    failed: "Couldn't post this. Please try again later.",
    network: 'Network error. Please check your connection and try again.',
  },
  admin: {
    login: {
      backToBlog: 'Back to blog',
      brandSub: 'Admin',
      title: 'Sign in to admin',
      lead: "Only the blog owner can sign in. Readers don't need an account.",
      username: 'Username',
      password: 'Password',
      captcha: 'Captcha',
      usernameRequired: 'Please enter your username',
      passwordRequired: 'Please enter your password',
      captchaRequired: 'Please enter the captcha',
      captchaHint: "Can't read it? Click the image for a new one",
      refreshCaptcha: 'Get a new captcha',
      rememberMe: 'Remember me',
      submit: 'Sign in',
      submitting: 'Signing in…',
      captchaNotLoaded: "The captcha hasn't loaded yet. Click the captcha image to try again.",
      captchaRenewed: 'A new captcha has been loaded.',
      renewedJoin: (error) => (/[.!?]$/.test(error) ? ' ' : '. '),
      errors: {
        badCaptcha: 'Wrong or expired captcha.',
        badCredentials: 'Wrong username or password.',
        tooFrequent: (s) =>
          s
            ? `Too many attempts. Please try again in ${s} ${s === 1 ? 'second' : 'seconds'}.`
            : 'Too many attempts. Please try again later.',
        network: 'Network error. Please try again later.',
        failed: 'Sign-in failed. Please try again later.',
      },
    },
  },
}

export const translations: Record<Locale, Messages> = { zh, en }

/** <html lang> 的取值 */
export const HTML_LANG: Record<Locale, string> = { zh: 'zh-CN', en: 'en' }
