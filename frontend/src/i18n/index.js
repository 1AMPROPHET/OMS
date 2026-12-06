import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

const STORAGE_KEY = 'oms.lang'

const resources = {
  zh: {
    translation: {
      header: {
        login: '登录',
        logout: '退出登录',
        language: '切换语言',
      },
      theme: {
        toLight: '切换为浅色模式',
        toDark: '切换为深色模式',
      },
      nav: {
        home: '首页',
        orders: '订单管理',
        insights: '数据洞察',
      },
      workspace: {
        menuLabel: '工作台',
        placeholder: '模块内容展示区',
        collapse: '收起侧边栏',
        expand: '展开侧边栏',
        menu: {
          overview: '总览',
          order: '订单',
          material: '物料',
          upload: '上传',
          account: '账号',
          setting: '设置',
        },
      },
      table: {
        label: '数据表格',
        search: '搜索…',
        filterAll: '全部',
        columns: '显示列',
        empty: '暂无数据',
        loading: '加载中…',
        total: '共 {{total}} 条',
        pageSize: '每页',
        previous: '上一页',
        next: '下一页',
        refresh: '刷新',
        clearAll: '清除全部',
        clearSearch: '清除搜索',
        clearFilter: '清除筛选',
        searchChip: '搜索：{{value}}',
        selected: '已选 {{count}} / {{total}}',
        pinColumns: '固定列',
        pinLeft: '固定到左侧',
        pinNone: '不固定',
        pinRight: '固定到右侧',
        selectionColumn: '选择列',
        sortableColumns: '排序',
      },
      account: {
        id: 'ID',
        username: '账号',
        role: '角色',
        email: '邮箱',
        department: '部门',
        jobTitle: '职位',
        status: '状态',
        location: '地区',
        joinedAt: '加入日期',
        lastLoginAt: '最近登录',
        createdAt: '创建时间',
      },
      home: {
        heroLine1: '订单',
        heroLine2: '即作品',
        description:
          '以更克制的方式管理复杂业务：清晰的订单流、可靠的协同和可读的数据，让每一次交付都值得被展示。',
        ctaLogin: '登录系统',
        ctaWorkspace: '进入工作台',
        ctaOrders: '查看订单',
        featureTitle: '精选模块',
        featureMeta: 'Selected Work',
        capabilitiesTitle: '能力清单',
        capabilitiesMeta: 'Capabilities',
        features: {
          orderFlow: {
            title: '订单全流程',
            description: '从创建到交付，实时掌握每一笔订单的流转状态。',
          },
          warehouse: {
            title: '仓储协同',
            description: '库存、拣货与出库环节在同一视图中高效协同。',
          },
          analytics: {
            title: '数据洞察',
            description: '用可视化指标发现趋势，让每一次决策有据可依。',
          },
        },
        capabilities: [
          '订单批量导入与快速创建',
          '订单状态与责任人实时追踪',
          '多维筛选与分页查询',
          '操作留痕与数据导出',
        ],
        footerCopyright: '© 2026 Order Management Studio',
        footerDesign: 'Design reference — Awwwards',
      },
      login: {
        membersArea: 'Members Area',
        welcomeLine1: 'Welcome',
        welcomeLine2: 'Back',
        description: '登录以进入订单工作台，查看并管理每一笔订单的流转与交付。',
        sectionLabel: 'Login',
        sectionIndex: '02 / 02',
        title: '登录',
        subtitle: '使用管理员账号继续',
        accountLabel: '账号 / Username',
        accountPlaceholder: '请输入账号',
        passwordLabel: '密码 / Password',
        passwordPlaceholder: '请输入密码',
        submit: '登录',
        backHome: '返回首页',
        copyright: 'OMS® 2026',
        errorTitle: '登录失败',
        errors: {
          invalid: '账号或密码错误',
          network: '无法连接服务器，请确认后端服务已启动',
          generic: '登录失败，请稍后重试',
        },
      },
    },
  },
  en: {
    translation: {
      header: {
        login: 'Sign In',
        logout: 'Sign Out',
        language: 'Switch language',
      },
      theme: {
        toLight: 'Switch to light mode',
        toDark: 'Switch to dark mode',
      },
      nav: {
        home: 'Home',
        orders: 'Orders',
        insights: 'Insights',
      },
      workspace: {
        menuLabel: 'Workspace',
        placeholder: 'Module content area',
        collapse: 'Collapse sidebar',
        expand: 'Expand sidebar',
        menu: {
          overview: 'Overview',
          order: 'Orders',
          material: 'Materials',
          upload: 'Upload',
          account: 'Account',
          setting: 'Settings',
        },
      },
      table: {
        label: 'Data table',
        search: 'Search…',
        filterAll: 'All',
        columns: 'Columns',
        empty: 'No data',
        loading: 'Loading…',
        total: '{{total}} items',
        pageSize: 'Rows',
        previous: 'Previous',
        next: 'Next',
        refresh: 'Refresh',
        clearAll: 'Clear all',
        clearSearch: 'Clear search',
        clearFilter: 'Clear filter',
        searchChip: 'Search: {{value}}',
        selected: '{{count}} of {{total}} selected',
        pinColumns: 'Pinned columns',
        pinLeft: 'Pin to left',
        pinNone: 'Unpinned',
        pinRight: 'Pin to right',
        selectionColumn: 'Selection column',
        sortableColumns: 'Sorting',
      },
      account: {
        id: 'ID',
        username: 'Account',
        role: 'Role',
        email: 'Email',
        department: 'Department',
        jobTitle: 'Title',
        status: 'Status',
        location: 'Location',
        joinedAt: 'Joined at',
        lastLoginAt: 'Last login',
        createdAt: 'Created at',
      },
      home: {
        heroLine1: 'Order',
        heroLine2: 'As Craft',
        description:
          'Manage complex operations with restraint: clear order flows, dependable collaboration, and readable data — so every delivery is worth showing.',
        ctaLogin: 'Sign In',
        ctaWorkspace: 'Enter Workspace',
        ctaOrders: 'View Orders',
        featureTitle: 'Selected Work',
        featureMeta: 'Selected Work',
        capabilitiesTitle: 'What We Do',
        capabilitiesMeta: 'Capabilities',
        features: {
          orderFlow: {
            title: 'Order Flow',
            description: 'Track every order in real time, from creation to delivery.',
          },
          warehouse: {
            title: 'Warehouse Sync',
            description: 'Coordinate inventory, picking, and dispatch in a single view.',
          },
          analytics: {
            title: 'Data Insights',
            description: 'Spot trends with visual metrics and make every decision count.',
          },
        },
        capabilities: [
          'Bulk order import and quick creation',
          'Real-time order status and owner tracking',
          'Multi-dimensional filters and pagination',
          'Audit trail and data export',
        ],
        footerCopyright: '© 2026 Order Management Studio',
        footerDesign: 'Design reference — Awwwards',
      },
      login: {
        membersArea: 'Members Area',
        welcomeLine1: 'Welcome',
        welcomeLine2: 'Back',
        description:
          'Sign in to the order workspace to monitor and manage every order from flow to delivery.',
        sectionLabel: 'Login',
        sectionIndex: '02 / 02',
        title: 'Sign In',
        subtitle: 'Continue with your admin account',
        accountLabel: 'Username',
        accountPlaceholder: 'Enter your username',
        passwordLabel: 'Password',
        passwordPlaceholder: 'Enter your password',
        submit: 'Sign In',
        backHome: 'Back to Home',
        copyright: 'OMS® 2026',
        errorTitle: 'Sign-In Failed',
        errors: {
          invalid: 'Incorrect username or password',
          network: 'Cannot reach the server. Please make sure the backend is running.',
          generic: 'Sign-in failed. Please try again later.',
        },
      },
    },
  },
}

function readInitialLanguage() {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'zh' || saved === 'en') return saved
  return navigator.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en'
}

function syncDocumentLanguage(language) {
  document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en'
}

const initialLanguage = readInitialLanguage()

i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage,
  fallbackLng: 'zh',
  interpolation: {
    escapeValue: false,
  },
})

syncDocumentLanguage(initialLanguage)

i18n.on('languageChanged', (language) => {
  localStorage.setItem(STORAGE_KEY, language)
  syncDocumentLanguage(language)
})

export default i18n
