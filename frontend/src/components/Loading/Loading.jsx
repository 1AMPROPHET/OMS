const BARS = [0, 1, 2, 3, 4]

/**
 * 通用加载态：HeroUI Pro 当前版本没有 Loader.wave，这里按其视觉规范自实现 wave 动画。
 * overlay 模式会铺满最近的定位父元素，父元素需设置 relative。
 */
export default function Loading({
  size = 'md',
  overlay = false,
  label,
  className = '',
}) {
  const classes = [
    'loading',
    `loading--${size}`,
    overlay ? 'loading-overlay' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div aria-live="polite" className={classes} role="status">
      <span aria-hidden="true" className="loading__wave">
        {BARS.map((index) => (
          <span className="loading__bar" key={index} />
        ))}
      </span>
      {label ? <span className="loading__label">{label}</span> : null}
    </div>
  )
}
