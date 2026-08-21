export interface BeautifyOptions {
  padding: number
  borderRadius: number
  borderWidth: number
  borderColor: string
  backgroundColor: string
  backgroundType: 'solid' | 'gradient' | 'image'
  gradientColors?: string[]
  backgroundImage?: string
  shadow: {
    x: number
    y: number
    blur: number
    color: string
  }
}

export async function beautifyScreenshot(
  imageSource: string,
  options: BeautifyOptions
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Canvas context not available'))
        return
      }

      const { padding, borderRadius, borderWidth, shadow } = options

      // 计算画布尺寸
      const totalPadding = padding * 2 + borderWidth * 2
      canvas.width = img.width + totalPadding
      canvas.height = img.height + totalPadding

      // 绘制背景
      drawBackground(ctx, canvas.width, canvas.height, options)

      // 绘制阴影
      ctx.shadowOffsetX = shadow.x
      ctx.shadowOffsetY = shadow.y
      ctx.shadowBlur = shadow.blur
      ctx.shadowColor = shadow.color

      // 绘制图片（带圆角）
      const imageX = padding + borderWidth
      const imageY = padding + borderWidth
      drawRoundedImage(ctx, img, imageX, imageY, img.width, img.height, borderRadius)

      // 绘制边框
      ctx.shadowColor = 'transparent'
      drawBorder(ctx, imageX, imageY, img.width, img.height, borderRadius, borderWidth, options.borderColor)

      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = imageSource
  })
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: BeautifyOptions
) {
  const { backgroundType, backgroundColor, gradientColors } = options

  if (backgroundType === 'solid') {
    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, width, height)
  } else if (backgroundType === 'gradient' && gradientColors && gradientColors.length >= 2) {
    const gradient = ctx.createLinearGradient(0, 0, width, height)
    gradientColors.forEach((color, index) => {
      gradient.addColorStop(index / (gradientColors.length - 1), color)
    })
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
  }
}

function drawRoundedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
  ctx.clip()
  ctx.drawImage(img, x, y, width, height)
  ctx.restore()
}

function drawBorder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  borderWidth: number,
  borderColor: string
) {
  if (borderWidth <= 0) return
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(
    x - borderWidth / 2,
    y - borderWidth / 2,
    width + borderWidth,
    height + borderWidth,
    radius + borderWidth / 2
  )
  ctx.strokeStyle = borderColor
  ctx.lineWidth = borderWidth
  ctx.stroke()
  ctx.restore()
}