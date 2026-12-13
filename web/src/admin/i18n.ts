// 后台（登录后）的界面文案，中 / 英两份。登录页的文案在 shared/translations.ts 的 admin.login，不在这里。
// 语言和前台、登录页是同一个选择（shared/language.ts，localStorage 键 zacblog_lang）。
// 用户内容（文章标题、分类 / 标签名、评论、昵称、接口返回的“匿名”）不是界面文案，原样显示，只会作为参数传进下面的函数。
// zh 和 en 都标注为 AdminMessages：任一语言少一个 key 都会让 tsc 报错。zh 逐字保留 ZB-16 之前的中文。

import { useCallback, useEffect, useRef } from 'react'
import { useLanguage, type Locale } from '../shared/language'

/** 有标题的后台页面 */
export type AdminPage =
  | 'dashboard'
  | 'articles'
  | 'newArticle'
  | 'editArticle'
  | 'categories'
  | 'tags'
  | 'comments'
  | 'messages'
  | 'readers'
  | 'notices'
  | 'files'
  | 'profile'

/** 页面标题上方的分组小标题 */
export type AdminGroup = 'overview' | 'content' | 'engagement' | 'site'

/** 分类 / 标签页（NamedListPage）按种类变化的文案 */
export interface NamedMessages {
  add: string
  edit: string
  search: string
  nameColumn: string
  nameRequired: string
  confirmDelete: (name: string) => string
}

/** IP / 关键字黑名单（BlockTable）按种类变化的文案 */
export interface BlockMessages {
  column: string
  add: string
  required: string
  placeholder: string
}

export interface AdminMessages {
  pages: Record<AdminPage, { title: string; lead: string | null }>
  groups: Record<AdminGroup, string>
  /** 浏览器标签页标题 */
  documentTitle: (page: string) => string
  layout: {
    brandSub: string
    homeLink: string
    sidebar: string
    viewBlog: string
    profile: string
    logout: string
    userMenu: string
    defaultUser: string
    tabs: string
    close: string
    closeTab: (title: string) => string
    closeOthers: string
    closeAll: string
    openMenu: string
    closeMenu: string
    expandMenu: string
    collapseMenu: string
  }
  notFound: { title: string; subTitle: string; back: string }
  common: {
    search: string
    reset: string
    edit: string
    delete: string
    save: string
    all: string
    actions: string
    id: string
    reason: string
    status: string
    createdAt: string
    deleted: string
    saved: string
    added: string
    total: (n: number) => string
    confirmDelete: string
    removeAttachment: (name: string) => string
    uploadAttachment: string
    attachments: string
  }
  status: {
    published: string
    draft: string
    normal: string
    closed: string
    blocked: string
  }
  upload: {
    button: string
    tooLarge: string
    uploaded: (name: string) => string
  }
  dashboard: {
    articles: string
    essays: string
    drafts: string
    comments: string
    messages: string
    views: string
    lastWeek: string
    byCategory: string
    byTag: string
  }
  articles: {
    new: string
    title: string
    titlePlaceholder: string
    category: string
    tag: string
    type: string
    article: string
    essay: string
    top: string
    views: string
    comments: string
    empty: string
    emptyFiltered: string
    emptyHint: string
    confirmDelete: (title: string) => string
  }
  editor: {
    info: string
    titleLabel: string
    titleRequired: string
    titlePlaceholder: string
    category: string
    categoryPlaceholder: string
    tags: string
    tagsPlaceholder: string
    summary: string
    summaryPlaceholder: string
    cover: string
    coverPlaceholder: string
    uploadCover: string
    coverPreview: string
    top: string
    essay: string
    format: string
    htmlLegacy: string
    body: string
    writeOrPreview: string
    write: string
    preview: string
    markdownPlaceholder: string
    htmlPlaceholder: string
    publish: string
    saveDraft: string
    back: string
    published: string
    drafted: string
  }
  named: Record<'categories' | 'tags', NamedMessages>
  /** 分类和标签共用的列 */
  namedArticleCount: string
  comments: {
    content: string
    contentPlaceholder: Record<'comments' | 'messages', string>
    reader: string
    readerPlaceholder: string
    articleId: string
    articleIdPlaceholder: string
    date: string
    nickname: string
    email: string
    article: string
    time: string
    authorBadge: string
    replyTo: (nickname: string) => string
    reply: string
    replyTitle: (nickname: string) => string
    replyContent: string
    replyLength: string
    replied: string
    deletedWithReplies: (n: number) => string
    confirmDelete: Record<'comments' | 'messages', string>
  }
  readers: {
    tabReaders: string
    tabIp: string
    tabKeyword: string
    search: string
    statusFilter: string
    allStatuses: string
    nickname: string
    email: string
    commentCount: string
    messageCount: string
    lastActive: string
    block: string
    unblock: string
    blockTitle: (email: string) => string
    blockReason: string
    blockReasonPlaceholder: string
    blocked: string
    unblocked: string
    confirmUnblock: (email: string) => string
    noEmail: string
    ip: BlockMessages
    keyword: BlockMessages
  }
  notices: {
    add: string
    edit: string
    search: string
    title: string
    titleRequired: string
    content: string
    contentLabel: string
    confirmDelete: (title: string) => string
  }
  files: {
    search: string
    name: string
    url: string
    size: string
    uploadedAt: string
    confirmDelete: string
  }
  profile: {
    changePassword: string
    oldPassword: string
    oldPasswordPlaceholder: string
    oldPasswordRequired: string
    newPassword: string
    newPasswordPlaceholder: string
    newPasswordRequired: string
    length: string
    tooLong: string
    sameAsOld: string
    confirmPassword: string
    confirmPasswordPlaceholder: string
    confirmPasswordRequired: string
    mismatch: string
    changed: string
  }
  /** api.ts errorText 自己的文案 */
  errors: {
    tooFrequent: (retryAfter: number | null) => string
    failed: (status: number) => string
    network: string
  }
}

const namedZh = (label: string): NamedMessages => ({
  add: `新增${label}`,
  edit: `修改${label}`,
  search: `搜索${label}名称`,
  nameColumn: `${label}名称`,
  nameRequired: `请输入${label}名称`,
  confirmDelete: (name) => `确认删除${label}「${name}」？`,
})

const blockZh = (label: string, placeholder: string): BlockMessages => ({
  column: label,
  add: `新增${label}`,
  required: `请输入${label}`,
  placeholder,
})

const zh: AdminMessages = {
  pages: {
    dashboard: { title: '首页', lead: '全站的文章、互动和阅读数据，以及最近 7 天的新增。' },
    articles: { title: '文章', lead: '写过的文章和随笔，置顶在前，再按创建时间倒序。' },
    newArticle: { title: '新建文章', lead: '左边写 Markdown，右边实时预览。' },
    editArticle: { title: '编辑文章', lead: '左边写 Markdown，右边实时预览。' },
    categories: { title: '分类', lead: '分类出现在前台侧栏和文章卡片上。' },
    tags: { title: '标签', lead: '标签用于前台标签云和筛选。' },
    comments: { title: '评论', lead: '文章下的评论，可以回复或删除。' },
    messages: { title: '留言', lead: '留言板上的留言，可以回复或删除。' },
    readers: { title: '读者管理', lead: '留下过评论或留言的读者，以及黑名单。' },
    notices: { title: '通知公告', lead: '显示在前台侧栏“最新公告”。' },
    files: { title: '文件', lead: '上传到服务器的图片和附件。' },
    profile: { title: '个人中心', lead: '修改登录密码。' },
  },
  groups: { overview: '概览', content: '内容', engagement: '互动', site: '站点' },
  documentTitle: (page) => `${page} · ZacBlog 后台`,
  layout: {
    brandSub: '后台',
    homeLink: 'Zac Blog 后台首页',
    sidebar: '侧栏',
    viewBlog: '查看博客',
    profile: '个人中心',
    logout: '退出登录',
    userMenu: '用户菜单',
    defaultUser: '管理员',
    tabs: '标签页',
    close: '关闭',
    closeTab: (title) => `关闭 ${title}`,
    closeOthers: '关闭其他',
    closeAll: '关闭所有',
    openMenu: '打开菜单',
    closeMenu: '关闭菜单',
    expandMenu: '展开菜单',
    collapseMenu: '收起菜单',
  },
  notFound: { title: '页面不存在', subTitle: '这个地址没有对应的后台页面', back: '返回首页' },
  common: {
    search: '搜索',
    reset: '重置',
    edit: '修改',
    delete: '删除',
    save: '保存',
    all: '全部',
    actions: '操作',
    id: '编号',
    reason: '原因',
    status: '状态',
    createdAt: '创建时间',
    deleted: '删除成功',
    saved: '保存成功',
    added: '添加成功',
    total: (n) => `共 ${n} 条`,
    confirmDelete: '确认删除？',
    removeAttachment: (name) => `移除附件 ${name}`,
    uploadAttachment: '上传附件',
    attachments: '附件',
  },
  status: { published: '已发布', draft: '草稿', normal: '正常', closed: '关闭', blocked: '已拉黑' },
  upload: {
    button: '上传文件',
    tooLarge: '单个文件不能超过 10MB',
    uploaded: (name) => `已上传 ${name}`,
  },
  dashboard: {
    articles: '文章',
    essays: '随笔',
    drafts: '草稿',
    comments: '评论',
    messages: '留言',
    views: '阅读量',
    lastWeek: '最近 7 天新增',
    byCategory: '分类文章数',
    byTag: '标签文章数',
  },
  articles: {
    new: '新建文章',
    title: '标题',
    titlePlaceholder: '请输入标题',
    category: '分类',
    tag: '标签',
    type: '类型',
    article: '文章',
    essay: '随笔',
    top: '置顶',
    views: '阅读',
    comments: '评论',
    empty: '还没有文章',
    emptyFiltered: '没有符合条件的文章',
    emptyHint: '换个关键词，或者点“重置”',
    confirmDelete: (title) => `确认删除文章「${title}」？`,
  },
  editor: {
    info: '文章信息',
    titleLabel: '标题',
    titleRequired: '请输入标题',
    titlePlaceholder: '文章标题',
    category: '分类',
    categoryPlaceholder: '请选择分类',
    tags: '标签',
    tagsPlaceholder: '请选择标签',
    summary: '简介',
    summaryPlaceholder: '文章简介',
    cover: '封面',
    coverPlaceholder: '填写图片链接，或右侧上传',
    uploadCover: '上传封面',
    coverPreview: '封面预览',
    top: '置顶',
    essay: '随笔',
    format: '正文格式',
    htmlLegacy: 'HTML（旧文章）',
    body: '正文',
    writeOrPreview: '编辑或预览',
    write: '编辑',
    preview: '预览',
    markdownPlaceholder: '# 用 Markdown 写正文',
    htmlPlaceholder: '<p>HTML 正文</p>',
    publish: '发布',
    saveDraft: '暂存',
    back: '返回',
    published: '发布成功',
    drafted: '已暂存',
  },
  named: { categories: namedZh('分类'), tags: namedZh('标签') },
  namedArticleCount: '文章数',
  comments: {
    content: '内容',
    contentPlaceholder: { comments: '评论内容包含', messages: '留言内容包含' },
    reader: '读者',
    readerPlaceholder: '邮箱或 user:id',
    articleId: '文章编号',
    articleIdPlaceholder: '文章 id',
    date: '日期',
    nickname: '昵称',
    email: '邮箱',
    article: '文章',
    time: '时间',
    authorBadge: '博主',
    replyTo: (nickname) => `回复 @${nickname}：`,
    reply: '回复',
    replyTitle: (nickname) => `回复 ${nickname}`,
    replyContent: '回复内容',
    replyLength: '回复内容为 1–255 字',
    replied: '回复成功',
    deletedWithReplies: (n) => `已删除 ${n} 条（含回复）`,
    confirmDelete: { comments: '删除这条评论及其所有回复？', messages: '删除这条留言及其所有回复？' },
  },
  readers: {
    tabReaders: '读者',
    tabIp: 'IP 黑名单',
    tabKeyword: '关键字黑名单',
    search: '搜索邮箱或昵称',
    statusFilter: '状态筛选',
    allStatuses: '全部状态',
    nickname: '昵称',
    email: '邮箱',
    commentCount: '评论数',
    messageCount: '留言数',
    lastActive: '最近一次',
    block: '拉黑',
    unblock: '解除',
    blockTitle: (email) => `拉黑 ${email}？`,
    blockReason: '拉黑原因',
    blockReasonPlaceholder: '原因（可选）',
    blocked: '已拉黑',
    unblocked: '已解除',
    confirmUnblock: (email) => `解除拉黑 ${email}？`,
    noEmail: '没有邮箱的旧注册读者无法按邮箱拉黑',
    ip: blockZh('IP', '例如 203.0.113.7'),
    keyword: blockZh('关键字', '命中昵称或内容即拦截，不区分大小写'),
  },
  notices: {
    add: '新增公告',
    edit: '修改公告',
    search: '搜索公告标题',
    title: '公告标题',
    titleRequired: '请输入公告标题',
    content: '公告内容',
    contentLabel: '内容（HTML）',
    confirmDelete: (title) => `确认删除公告「${title}」？`,
  },
  files: {
    search: '搜索文件名',
    name: '文件名',
    url: '地址',
    size: '大小',
    uploadedAt: '上传时间',
    confirmDelete: '删除后文章和公告里的附件也会移除，确认删除？',
  },
  profile: {
    changePassword: '修改密码',
    oldPassword: '旧密码',
    oldPasswordPlaceholder: '请输入旧密码',
    oldPasswordRequired: '旧密码不能为空',
    newPassword: '新密码',
    newPasswordPlaceholder: '请输入新密码',
    newPasswordRequired: '新密码不能为空',
    length: '长度在 6 到 64 个字符',
    tooLong: '新密码太长（最多 72 字节）',
    sameAsOld: '新密码不能与旧密码相同',
    confirmPassword: '确认密码',
    confirmPasswordPlaceholder: '请确认新密码',
    confirmPasswordRequired: '确认密码不能为空',
    mismatch: '两次输入的密码不一致',
    changed: '修改成功',
  },
  errors: {
    tooFrequent: (s) => (s ? `操作太频繁，请 ${s} 秒后再试` : '操作太频繁，请稍后再试'),
    failed: (status) => `请求失败（${status}）`,
    network: '网络错误，请稍后再试',
  },
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const en: AdminMessages = {
  pages: {
    dashboard: {
      title: 'Dashboard',
      lead: 'Articles, engagement and reading numbers for the whole site, plus the last 7 days.',
    },
    articles: { title: 'Articles', lead: 'Articles and essays you have written: pinned first, then newest first.' },
    newArticle: { title: 'New article', lead: 'Write Markdown on the left, see the preview on the right.' },
    editArticle: { title: 'Edit article', lead: 'Write Markdown on the left, see the preview on the right.' },
    categories: { title: 'Categories', lead: 'Categories appear in the blog sidebar and on article cards.' },
    tags: { title: 'Tags', lead: 'Tags power the tag cloud and filters on the blog.' },
    comments: { title: 'Comments', lead: 'Comments on articles. Reply to them or delete them.' },
    messages: { title: 'Messages', lead: 'Messages on the guestbook. Reply to them or delete them.' },
    readers: { title: 'Readers', lead: 'Readers who left a comment or message, and the blocklists.' },
    notices: { title: 'Notices', lead: 'Shown under “Latest notice” in the blog sidebar.' },
    files: { title: 'Files', lead: 'Images and attachments uploaded to the server.' },
    profile: { title: 'Profile', lead: 'Change your sign-in password.' },
  },
  groups: { overview: 'Overview', content: 'Content', engagement: 'Engagement', site: 'Site' },
  documentTitle: (page) => `${page} · ZacBlog Admin`,
  layout: {
    brandSub: 'Admin',
    homeLink: 'Zac Blog admin home',
    sidebar: 'Sidebar',
    viewBlog: 'View blog',
    profile: 'Profile',
    logout: 'Sign out',
    userMenu: 'User menu',
    defaultUser: 'Admin',
    tabs: 'Tabs',
    close: 'Close',
    closeTab: (title) => `Close ${title}`,
    closeOthers: 'Close others',
    closeAll: 'Close all',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    expandMenu: 'Expand menu',
    collapseMenu: 'Collapse menu',
  },
  notFound: { title: 'Page not found', subTitle: "There's no admin page at this address.", back: 'Back to dashboard' },
  common: {
    search: 'Search',
    reset: 'Reset',
    edit: 'Edit',
    delete: 'Delete',
    save: 'Save',
    all: 'All',
    actions: 'Actions',
    id: 'ID',
    reason: 'Reason',
    status: 'Status',
    createdAt: 'Created',
    deleted: 'Deleted',
    saved: 'Saved',
    added: 'Added',
    total: (n) => `${plural(n, 'item', 'items')} in total`,
    confirmDelete: 'Delete this?',
    removeAttachment: (name) => `Remove attachment ${name}`,
    uploadAttachment: 'Upload attachment',
    attachments: 'Attachments',
  },
  status: { published: 'Published', draft: 'Draft', normal: 'Active', closed: 'Closed', blocked: 'Blocked' },
  upload: {
    button: 'Upload file',
    tooLarge: 'Each file must be 10 MB or less.',
    uploaded: (name) => `Uploaded ${name}`,
  },
  dashboard: {
    articles: 'Articles',
    essays: 'Essays',
    drafts: 'Drafts',
    comments: 'Comments',
    messages: 'Messages',
    views: 'Views',
    lastWeek: 'New in the last 7 days',
    byCategory: 'Articles by category',
    byTag: 'Articles by tag',
  },
  articles: {
    new: 'New article',
    title: 'Title',
    titlePlaceholder: 'Enter a title',
    category: 'Category',
    tag: 'Tag',
    type: 'Type',
    article: 'Article',
    essay: 'Essay',
    top: 'Pinned',
    views: 'Views',
    comments: 'Comments',
    empty: 'No articles yet',
    emptyFiltered: 'No articles match these filters',
    emptyHint: 'Try another keyword, or click “Reset”',
    confirmDelete: (title) => `Delete the article “${title}”?`,
  },
  editor: {
    info: 'Article details',
    titleLabel: 'Title',
    titleRequired: 'Please enter a title',
    titlePlaceholder: 'Article title',
    category: 'Category',
    categoryPlaceholder: 'Choose a category',
    tags: 'Tags',
    tagsPlaceholder: 'Choose tags',
    summary: 'Summary',
    summaryPlaceholder: 'Article summary',
    cover: 'Cover',
    coverPlaceholder: 'Paste an image link, or upload on the right',
    uploadCover: 'Upload cover',
    coverPreview: 'Cover preview',
    top: 'Pinned',
    essay: 'Essay',
    format: 'Body format',
    htmlLegacy: 'HTML (legacy articles)',
    body: 'Body',
    writeOrPreview: 'Write or preview',
    write: 'Write',
    preview: 'Preview',
    markdownPlaceholder: '# Write the body in Markdown',
    htmlPlaceholder: '<p>HTML body</p>',
    publish: 'Publish',
    saveDraft: 'Save draft',
    back: 'Back',
    published: 'Published',
    drafted: 'Draft saved',
  },
  named: {
    categories: {
      add: 'New category',
      edit: 'Edit category',
      search: 'Search category names',
      nameColumn: 'Category name',
      nameRequired: 'Please enter a category name',
      confirmDelete: (name) => `Delete the category “${name}”?`,
    },
    tags: {
      add: 'New tag',
      edit: 'Edit tag',
      search: 'Search tag names',
      nameColumn: 'Tag name',
      nameRequired: 'Please enter a tag name',
      confirmDelete: (name) => `Delete the tag “${name}”?`,
    },
  },
  namedArticleCount: 'Articles',
  comments: {
    content: 'Content',
    contentPlaceholder: { comments: 'Comment contains', messages: 'Message contains' },
    reader: 'Reader',
    readerPlaceholder: 'Email or user:id',
    articleId: 'Article ID',
    articleIdPlaceholder: 'Article id',
    date: 'Date',
    nickname: 'Nickname',
    email: 'Email',
    article: 'Article',
    time: 'Time',
    authorBadge: 'Author',
    replyTo: (nickname) => `Reply to @${nickname}: `,
    reply: 'Reply',
    replyTitle: (nickname) => `Reply to ${nickname}`,
    replyContent: 'Reply',
    replyLength: 'A reply must be 1–255 characters.',
    replied: 'Reply sent',
    deletedWithReplies: (n) => `Deleted ${plural(n, 'item', 'items')} (including replies)`,
    confirmDelete: {
      comments: 'Delete this comment and all its replies?',
      messages: 'Delete this message and all its replies?',
    },
  },
  readers: {
    tabReaders: 'Readers',
    tabIp: 'IP blocklist',
    tabKeyword: 'Keyword blocklist',
    search: 'Search email or nickname',
    statusFilter: 'Filter by status',
    allStatuses: 'All statuses',
    nickname: 'Nickname',
    email: 'Email',
    commentCount: 'Comments',
    messageCount: 'Messages',
    lastActive: 'Last active',
    block: 'Block',
    unblock: 'Unblock',
    blockTitle: (email) => `Block ${email}?`,
    blockReason: 'Reason for blocking',
    blockReasonPlaceholder: 'Reason (optional)',
    blocked: 'Blocked',
    unblocked: 'Unblocked',
    confirmUnblock: (email) => `Unblock ${email}?`,
    noEmail: "Older registered readers without an email can't be blocked by email",
    ip: { column: 'IP', add: 'Add IP', required: 'Please enter an IP', placeholder: 'e.g. 203.0.113.7' },
    keyword: {
      column: 'Keyword',
      add: 'Add keyword',
      required: 'Please enter a keyword',
      placeholder: 'Blocks any nickname or content containing it, case-insensitive',
    },
  },
  notices: {
    add: 'New notice',
    edit: 'Edit notice',
    search: 'Search notice titles',
    title: 'Notice title',
    titleRequired: 'Please enter a notice title',
    content: 'Notice content',
    contentLabel: 'Content (HTML)',
    confirmDelete: (title) => `Delete the notice “${title}”?`,
  },
  files: {
    search: 'Search file names',
    name: 'File name',
    url: 'URL',
    size: 'Size',
    uploadedAt: 'Uploaded',
    confirmDelete: 'Articles and notices will lose this attachment too. Delete it?',
  },
  profile: {
    changePassword: 'Change password',
    oldPassword: 'Current password',
    oldPasswordPlaceholder: 'Enter your current password',
    oldPasswordRequired: 'Current password is required',
    newPassword: 'New password',
    newPasswordPlaceholder: 'Enter a new password',
    newPasswordRequired: 'New password is required',
    length: 'Must be 6 to 64 characters',
    tooLong: 'The new password is too long (72 bytes at most)',
    sameAsOld: 'The new password must be different from the current one',
    confirmPassword: 'Confirm password',
    confirmPasswordPlaceholder: 'Enter the new password again',
    confirmPasswordRequired: 'Please confirm the new password',
    mismatch: "The two passwords don't match",
    changed: 'Password changed',
  },
  errors: {
    tooFrequent: (s) =>
      s
        ? `Too many requests. Please try again in ${plural(s, 'second', 'seconds')}.`
        : 'Too many requests. Please try again later.',
    failed: (status) => `Request failed (${status})`,
    network: 'Network error. Please try again later.',
  },
}

export const adminTranslations: Record<Locale, AdminMessages> = { zh, en }

/**
 * 服务器返回的中文 msg（server/src/main/java 里的字面量）在英文界面下的译文，按原文精确匹配。
 * 不在表里的消息原样显示，宁可是中文也不留空。
 */
export const SERVER_MESSAGES_EN: Record<string, string> = {
  // AuthService
  验证码错误或已过期: 'Wrong or expired captcha.',
  用户名或密码错误: 'Wrong username or password.',
  // SecurityConfig
  未登录或登录已过期: 'Not signed in, or the session has expired.',
  无权访问: 'Access denied.',
  // AdminProfileController
  旧密码错误: 'The current password is wrong.',
  '新密码过长：UTF-8 编码后不能超过 72 字节': 'The new password is too long: at most 72 bytes in UTF-8.',
  新密码不能与旧密码相同: 'The new password must be different from the current one.',
  // AdminContentService
  分类不存在: 'That category does not exist.',
  标签不存在: 'A selected tag does not exist.',
  '分类下还有文章，不能删除': "This category still has articles, so it can't be deleted.",
  名称已存在: 'That name already exists.',
  附件不存在: 'An attachment does not exist.',
  // ReaderService
  '该 IP 已在黑名单中': 'This IP is already on the blocklist.',
  该关键字已在黑名单中: 'This keyword is already on the blocklist.',
  邮箱格式不正确: 'Invalid email address.',
  // CommentService
  '提交失败，请稍后再试或联系博主': 'Submission failed. Please try again later or contact the author.',
  昵称和内容不能为空: 'Nickname and content are required.',
  回复的评论不存在: 'The comment being replied to does not exist.',
  // FileService、ProfileController
  文件不能为空: 'The file is empty.',
  不支持的文件类型: 'This file type is not supported.',
  非法路径: 'Invalid path.',
  // ApiException、GlobalExceptionHandler
  资源不存在: 'Not found.',
  '请求太频繁，请稍后再试': 'Too many requests. Please try again later.',
  参数错误: 'Invalid request.',
  '文件过大，单个文件不能超过 10MB': 'The file is too large. Each file must be 10 MB or less.',
  不支持的请求方法: 'Method not allowed.',
  服务器内部错误: 'Internal server error.',
}

/**
 * 字段校验失败时服务器返回“字段名 + 空格 + 说明”（GlobalExceptionHandler、ReaderService），
 * 例如 “status 只能是 published 或 draft”、“title 不能为空”。字段名是英文，原样保留，只翻译说明。
 */
const FIELD_SUFFIXES_EN: Record<string, string> = {
  不能为空: 'must not be empty',
  '只能是 markdown 或 html': 'must be markdown or html',
  '只能是 published 或 draft': 'must be published or draft',
  '只能是 normal 或 closed': 'must be normal or closed',
  '必须是 http(s) 地址': 'must be an http(s) URL',
}

/** 服务器消息的英文；不认识的返回 null */
export function translateServerMessage(msg: string): string | null {
  const exact = SERVER_MESSAGES_EN[msg]
  if (exact) return exact
  const field = /^([A-Za-z][\w.[\]]*) (.+)$/.exec(msg)
  if (!field) return null
  const [, name, rest] = field
  const suffix = FIELD_SUFFIXES_EN[rest]
  if (suffix) return `${name} ${suffix}`
  // Hibernate Validator 中文环境下 @Size 的默认消息
  const size = /^个数必须在(\d+)和(\d+)之间$/.exec(rest)
  if (size) return `${name} size must be between ${size[1]} and ${size[2]}`
  return null
}

/** 后台当前语言的文案 */
export function useAdminT(): AdminMessages {
  return adminTranslations[useLanguage().locale]
}

/**
 * 给异步回调用：返回的函数引用不变，调用时读的是最新的语言。
 * 请求发出后切换了语言，完成时的提示也用新语言；也不必把 locale 放进取数 effect 的依赖里。
 */
export function useLatestLocale(): () => Locale {
  const { locale } = useLanguage()
  const ref = useRef(locale)
  useEffect(() => {
    ref.current = locale
  }, [locale])
  return useCallback(() => ref.current, [])
}
