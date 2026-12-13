import './wave.css'

/**
 * 大图底部的波浪动画（来自旧站 WaveComponent.vue）：前台首页和后台登录页共用。
 * fade：波浪下面再接一段渐变过渡到页面底色（首页要，登录页不要）
 */
export default function Wave({ fade = true }: { fade?: boolean }) {
  return (
    <div className="wave-wrapper" aria-hidden="true">
      <svg className="waves" viewBox="0 24 150 28" preserveAspectRatio="none" shapeRendering="auto">
        <defs>
          <path id="gentle-wave" d="M-160 44c30 0 58-18 88-18s 58 18 88 18 58-18 88-18 58 18 88 18 v44h-352z" />
        </defs>
        <g className="parallax">
          {/* 四层的颜色在 tokens.css 的 --wave-1…4，深色模式下跟着变 */}
          <use href="#gentle-wave" x="48" y="0" />
          <use href="#gentle-wave" x="48" y="3" />
          <use href="#gentle-wave" x="48" y="5" />
          <use href="#gentle-wave" x="48" y="7" />
        </g>
      </svg>
      {fade && <div className="wave-fade" />}
    </div>
  )
}
