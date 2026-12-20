const PANEL = 'rounded-none retro-panel'

export default defineAppConfig({
  ui: {
    colors: {
      primary: 'blue',
      neutral: 'neutral',
    },
    icons: {
      arrowDown: 'i-pixelarticons-arrow-down',
      arrowLeft: 'i-pixelarticons-arrow-left',
      arrowRight: 'i-pixelarticons-arrow-right',
      arrowUp: 'i-pixelarticons-arrow-up',
      caution: 'i-pixelarticons-alert',
      check: 'i-pixelarticons-check',
      chevronDoubleLeft: 'i-pixelarticons-chevron-left-2',
      chevronDoubleRight: 'i-pixelarticons-chevron-right-2',
      chevronDown: 'i-pixelarticons-chevron-down',
      chevronLeft: 'i-pixelarticons-chevron-left',
      chevronRight: 'i-pixelarticons-chevron-right',
      chevronUp: 'i-pixelarticons-chevron-up',
      close: 'i-pixelarticons-close',
      copy: 'i-pixelarticons-copy',
      copyCheck: 'i-pixelarticons-check',
      dark: 'i-pixelarticons-moon',
      drag: 'i-pixelarticons-drag-and-drop',
      ellipsis: 'i-pixelarticons-more-horizontal',
      error: 'i-pixelarticons-close-box',
      external: 'i-pixelarticons-external-link',
      eye: 'i-pixelarticons-eye',
      eyeOff: 'i-pixelarticons-eye-off',
      file: 'i-pixelarticons-file',
      folder: 'i-pixelarticons-folder',
      folderOpen: 'i-pixelarticons-folder',
      hash: 'i-pixelarticons-hash',
      info: 'i-pixelarticons-info-box',
      light: 'i-pixelarticons-sun',
      loading: 'i-pixelarticons-loader',
      menu: 'i-pixelarticons-menu',
      minus: 'i-pixelarticons-minus',
      panelClose: 'i-pixelarticons-backburger',
      panelOpen: 'i-pixelarticons-forwardburger',
      plus: 'i-pixelarticons-plus',
      reload: 'i-pixelarticons-reload',
      search: 'i-pixelarticons-search',
      star: 'i-pixelarticons-star',
      stop: 'i-pixelarticons-square',
      success: 'i-pixelarticons-checkbox-on',
      system: 'i-pixelarticons-monitor',
      tip: 'i-pixelarticons-lightbulb',
      upload: 'i-pixelarticons-upload',
      warning: 'i-pixelarticons-warning-box',
    },
    alert: {
      slots: { root: 'rounded-none retro-alert', title: 'font-pixel text-base' },
    },
    avatar: {
      slots: { root: 'rounded-none' },
    },
    badge: {
      slots: { base: 'rounded-none retro-badge' },
    },
    button: {
      slots: { base: 'rounded-none font-pixel font-semibold' },
      variants: {
        variant: {
          solid: 'retro-btn',
          outline: 'retro-btn',
          soft: 'retro-btn',
          subtle: 'retro-btn',
          ghost: 'retro-ghost',
          link: '',
        },
      },
      defaultVariants: {
        color: 'primary',
      },
    },
    dropdownMenu: {
      slots: { content: PANEL, item: 'rounded-none' },
    },
    formField: {
      slots: { label: 'font-pixel text-[0.9375rem]' },
    },
    input: {
      slots: { base: 'rounded-none retro-field' },
    },
    modal: {
      slots: { content: PANEL },
    },
    popover: {
      slots: { content: PANEL },
    },
    progress: {
      slots: { base: 'rounded-none retro-meter', indicator: 'rounded-none' },
    },
    radioGroup: {
      slots: { base: 'rounded-none', indicator: 'rounded-none after:rounded-none' },
    },
    selectMenu: {
      slots: { base: 'rounded-none retro-field', content: PANEL, item: 'rounded-none' },
    },
    textarea: {
      slots: { base: 'rounded-none retro-field' },
    },
    toast: {
      slots: { root: PANEL, title: 'font-pixel text-base' },
    },
  },
})
