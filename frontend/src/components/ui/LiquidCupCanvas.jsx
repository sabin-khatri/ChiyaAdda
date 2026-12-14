import { useEffect, useRef } from 'react'

const LiquidCupCanvas = ({ teaColor, milkLevel }) => {
  const canvasRef = useRef(null)
  const rippleRef = useRef(0)
  const dropletsRef = useRef([])
  const mouseRef = useRef({ x: null, y: null })
  const prevPropsRef = useRef({ teaColor, milkLevel })

  // Trigger a splash ripple + droplets
  const triggerSplash = (strength = 13, count = 6) => {
    rippleRef.current = Math.max(rippleRef.current, strength)
    const canvas = canvasRef.current
    const width = canvas ? canvas.width : 192
    for (let i = 0; i < count; i++) {
      dropletsRef.current.push({
        x: width * 0.25 + Math.random() * width * 0.5,
        y: 36,
        vx: (Math.random() - 0.5) * 2.4,
        vy: -1.8 - Math.random() * 2.2,
        r: 1.5 + Math.random() * 2,
        life: 1,
      })
    }
  }

  // Trigger splash when brew settings change
  useEffect(() => {
    const prev = prevPropsRef.current
    if (prev.teaColor !== teaColor || prev.milkLevel !== milkLevel) {
      triggerSplash(8, 4)
      prevPropsRef.current = { teaColor, milkLevel }
    }
  }, [teaColor, milkLevel])

  const handleClick = () => {
    triggerSplash(14, 8)
  }

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    mouseRef.current.x = e.clientX - rect.left
    mouseRef.current.y = e.clientY - rect.top
    rippleRef.current = Math.min(8, rippleRef.current + 0.65)
  }

  const handleMouseLeave = () => {
    mouseRef.current.x = null
    mouseRef.current.y = null
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animationFrameId
    let time = 0
    let currentRipple = 0

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      currentRipple += (rippleRef.current - currentRipple) * 0.14
      if (rippleRef.current > 0.08) {
        rippleRef.current *= 0.94
      } else {
        rippleRef.current = 0
      }

      ctx.save()

      // 1. Clip path matching the crystal glass cup rounded-bottom shape
      ctx.beginPath()
      ctx.moveTo(4, 0)
      ctx.lineTo(188, 0)
      ctx.lineTo(188, 70)
      ctx.quadraticCurveTo(188, 140, 144, 140)
      ctx.lineTo(48, 140)
      ctx.quadraticCurveTo(4, 140, 4, 70)
      ctx.closePath()
      ctx.clip()

      // 2. Draw Liquid with dual harmonic water-glass waves
      const liquidTopY = 38
      ctx.fillStyle = teaColor

      ctx.beginPath()
      ctx.moveTo(0, canvas.height)
      ctx.lineTo(0, liquidTopY)

      for (let x = 0; x <= canvas.width; x += 2) {
        const ambientWave = Math.sin(x * 0.045 + time * 0.8) * 1.4
        const wave = Math.sin(x * 0.085 + time * 1.35) * currentRipple
        const secondaryWave = Math.cos(x * 0.04 - time * 0.7) * (currentRipple * 0.3)
        ctx.lineTo(x, liquidTopY + ambientWave + wave + secondaryWave)
      }
      ctx.lineTo(canvas.width, canvas.height)
      ctx.closePath()
      ctx.fill()

      // 3. Caustic water-glass refraction glow at the base
      const causticGrad = ctx.createRadialGradient(
        96 + Math.sin(time * 0.6) * 18,
        125,
        6,
        96,
        125,
        75
      )
      causticGrad.addColorStop(0, 'rgba(255, 255, 255, 0.28)')
      causticGrad.addColorStop(1, 'rgba(255, 255, 255, 0)')
      ctx.fillStyle = causticGrad
      ctx.fillRect(0, 75, canvas.width, 70)

      // 4. Surface meniscus / foam highlight
      ctx.fillStyle = milkLevel > 0 ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.22)'
      ctx.beginPath()
      ctx.moveTo(0, liquidTopY - 3)
      for (let x = 0; x <= canvas.width; x += 4) {
        const ambientWave = Math.sin(x * 0.045 + time * 0.8) * 1.4
        const wave = Math.sin(x * 0.085 + time * 1.35) * currentRipple
        ctx.lineTo(x, liquidTopY + ambientWave + wave - 2)
      }
      for (let x = canvas.width; x >= 0; x -= 4) {
        const ambientWave = Math.sin(x * 0.045 + time * 0.8) * 1.4
        const wave = Math.sin(x * 0.085 + time * 1.35) * currentRipple
        ctx.lineTo(x, liquidTopY + ambientWave + wave + 3)
      }
      ctx.closePath()
      ctx.fill()

      // 5. Rising micro-bubbles inside the glass
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
      for (let i = 0; i < 6; i++) {
        const progress = ((time * 0.25 + i * 0.19) % 1)
        const bubbleX = 28 + ((i * 29) % 136) + Math.sin(time + i) * 5
        const bubbleY = 132 - progress * 88
        ctx.beginPath()
        ctx.arc(bubbleX, bubbleY, 1.5 + (i % 2), 0, Math.PI * 2)
        ctx.fill()
      }

      // 6. Splash droplets
      dropletsRef.current = dropletsRef.current.filter((d) => d.life > 0.05)
      for (const drop of dropletsRef.current) {
        drop.x += drop.vx
        drop.y += drop.vy
        drop.vy += 0.16
        drop.life *= 0.94
        ctx.fillStyle = `rgba(255, 255, 255, ${drop.life * 0.75})`
        ctx.beginPath()
        ctx.arc(drop.x, drop.y, drop.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // 7. Crystal glass vertical specular reflection streaks
      const glassHighlight = ctx.createLinearGradient(14, 0, 34, 0)
      glassHighlight.addColorStop(0, 'rgba(255, 255, 255, 0.45)')
      glassHighlight.addColorStop(1, 'rgba(255, 255, 255, 0)')
      ctx.fillStyle = glassHighlight
      ctx.fillRect(14, 8, 16, 118)

      ctx.restore()

      time += 0.08
      animationFrameId = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      cancelAnimationFrame(animationFrameId)
    }
  }, [teaColor, milkLevel])

  return (
    <canvas
      ref={canvasRef}
      width={192}
      height={144}
      onClick={handleClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="absolute bottom-1 left-1 rounded-b-[38px] z-10 cursor-pointer block"
      title="Click or hover to ripple the glass!"
    />
  )
}

export default LiquidCupCanvas
