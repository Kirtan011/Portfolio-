"use client"

import React, { useState, useMemo, useRef } from "react"

type SkillValue = string[] | Record<string, string[]>

interface SkillGraphProps {
  skills: Record<string, SkillValue>
  rootLabel?: string
}

const CATEGORY_COLORS = [
  "var(--primary)",
  "#10b981", // emerald
  "#3b82f6", // blue
  "#f59e0b", // amber
  "#ec4899", // pink
  "#8b5cf6", // violet
]

export function SkillGraph({ skills, rootLabel = "Skills" }: SkillGraphProps) {
  const categories = useMemo(() => Object.entries(skills), [skills])
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null)
  const [hoveredSkill, setHoveredSkill] = useState<{ category: string; skill: string } | null>(null)
  const [rotation, setRotation] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const dragRef = useRef<{ startAngle: number; startRotation: number }>({
    startAngle: 0,
    startRotation: 0,
  })

  const getPointerAngle = (clientX: number, clientY: number) => {
    if (!svgRef.current) return 0
    const rect = svgRef.current.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI
  }

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      startAngle: getPointerAngle(e.clientX, e.clientY),
      startRotation: rotation,
    }
    setIsDragging(true)
  }

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging) return
    const currentAngle = getPointerAngle(e.clientX, e.clientY)
    const delta = currentAngle - dragRef.current.startAngle
    setRotation(dragRef.current.startRotation + delta)
  }

  const handlePointerUp = () => {
    setIsDragging(false)
  }
  const effectiveCategory = hoveredSkill
    ? hoveredSkill.category
    : hoveredCategory !== null
      ? hoveredCategory
      : activeCategory

  const graphData = useMemo(() => {
    const totalCats = categories.length
    if (totalCats === 0) return []

    const catRadius = 82
    const subRadius = 138
    const leafRadius = 195
    const sectorSize = (2 * Math.PI) / totalCats
    const startAngleOffset = -Math.PI

    const toLabelOrient = (angle: number) => {
      let deg = (angle * 180) / Math.PI
      while (deg > 180) deg -= 360
      while (deg < -180) deg += 360
      const isLeft = deg > 90 || deg < -90
      return { rotateDeg: isLeft ? deg + 180 : deg, isLeft }
    }

    return categories.map(([name, value], catIdx) => {
      const catAngle = startAngleOffset + catIdx * sectorSize + sectorSize / 2
      const cx = Math.cos(catAngle) * catRadius
      const cy = Math.sin(catAngle) * catRadius
      const color = CATEGORY_COLORS[catIdx % CATEGORY_COLORS.length]
      const usableSector = sectorSize * 0.82

      const subBranches: {
        name: string
        sx: number
        sy: number
        rotateDeg: number
        isLeft: boolean
        leaves: { label: string; x: number; y: number; rotateDeg: number; isLeft: boolean }[]
      }[] = []

      const directLeaves: { label: string; x: number; y: number; rotateDeg: number; isLeft: boolean }[] = []

      if (Array.isArray(value)) {
        const leafStart = catAngle - usableSector / 2
        const leafStep = value.length > 1 ? usableSector / (value.length - 1) : 0

        value.forEach((label, leafIdx) => {
          const angle = value.length === 1 ? catAngle : leafStart + leafIdx * leafStep
          const { rotateDeg, isLeft } = toLabelOrient(angle)
          directLeaves.push({
            label,
            x: Math.cos(angle) * leafRadius,
            y: Math.sin(angle) * leafRadius,
            rotateDeg,
            isLeft,
          })
        })
      } else {
        const entries = Object.entries(value)
        const totalLeaves = entries.reduce((acc, [, arr]) => acc + arr.length, 0)
        const leafStart = catAngle - usableSector / 2
        const leafStep = totalLeaves > 1 ? usableSector / (totalLeaves - 1) : 0
        let globalLeafIdx = 0

        entries.forEach(([subName, items]) => {
          const subStartIdx = globalLeafIdx
          const subLeaves = items.map((label) => {
            const angle = totalLeaves === 1 ? catAngle : leafStart + globalLeafIdx * leafStep
            globalLeafIdx++
            const { rotateDeg, isLeft } = toLabelOrient(angle)
            return {
              label,
              x: Math.cos(angle) * (leafRadius + 15),
              y: Math.sin(angle) * (leafRadius + 15),
              rotateDeg,
              isLeft,
            }
          })

          const subMidIdx = subStartIdx + (items.length - 1) / 2
          const subAngle = totalLeaves === 1 ? catAngle : leafStart + subMidIdx * leafStep
          const { rotateDeg, isLeft } = toLabelOrient(subAngle)

          subBranches.push({
            name: subName,
            sx: Math.cos(subAngle) * subRadius,
            sy: Math.sin(subAngle) * subRadius,
            rotateDeg,
            isLeft,
            leaves: subLeaves,
          })
        })
      }

      const catLabelR = catRadius + 24
      const clx = Math.cos(catAngle) * catLabelR
      const cly = Math.sin(catAngle) * catLabelR

      return {
        name,
        cx,
        cy,
        clx,
        cly,
        color,
        leaves: directLeaves,
        subBranches,
      }
    })
  }, [categories])

  const handleToggle = (name: string) => {
    setActiveCategory((prev) => (prev === name ? null : name))
  }

  return (
    <div className="w-full flex flex-col items-center justify-center py-3 px-4">
      {/* Category filter pills */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-1">
        <button
          type="button"
          onClick={() => setActiveCategory(null)}
          className={`px-3 py-1 text-xs font-medium uppercase tracking-wider border transition-colors ${
            activeCategory === null
              ? "border-primary bg-primary/10 text-primary"
              : "border-border text-muted-foreground hover:text-foreground"
          }`}
        >
          All
        </button>
        {graphData.map((cat) => {
          const isOn = activeCategory === cat.name
          return (
            <button
              key={cat.name}
              type="button"
              onClick={() => handleToggle(cat.name)}
              onMouseEnter={() => setHoveredCategory(cat.name)}
              onMouseLeave={() => setHoveredCategory(null)}
              className={`px-3 py-1 text-xs font-medium uppercase tracking-wider border transition-colors ${
                isOn
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {cat.name}
            </button>
          )
        })}
      </div>

      {/* Mobile view: touch-friendly category cards */}
      <div className="w-full sm:hidden space-y-3 mt-2">
        {graphData
          .filter((cat) => activeCategory === null || activeCategory === cat.name)
          .map((cat) => (
            <div
              key={`mobile-${cat.name}`}
              className="border border-border bg-card/40 p-4 space-y-3"
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <h3 className="text-xs font-semibold uppercase tracking-widest text-foreground">
                  {cat.name}
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {cat.leaves.map((leaf) => (
                  <span
                    key={`mobile-skill-${cat.name}-${leaf.label}`}
                    className="inline-flex items-center bg-secondary/50 border border-border/50 px-2.5 py-1 text-xs font-medium text-foreground"
                  >
                    {leaf.label}
                  </span>
                ))}
                {cat.subBranches.map((sub) => (
                  <div key={`mobile-sub-${cat.name}-${sub.name}`} className="w-full pt-1 space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {sub.name}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {sub.leaves.map((leaf) => (
                        <span
                          key={`mobile-skill-${cat.name}-${sub.name}-${leaf.label}`}
                          className="inline-flex items-center bg-secondary/50 border border-border/50 px-2.5 py-1 text-xs font-medium text-foreground"
                        >
                          {leaf.label}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
      </div>

      {/* Desktop/Tablet view: radial SVG skill graph */}
      <div className="hidden sm:block w-full max-w-[680px] aspect-square">
        <svg
          ref={svgRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full h-full select-none touch-none ${
            isDragging ? "cursor-grabbing" : "cursor-grab"
          }`}
          viewBox="-320 -310 640 620"
          role="img"
          aria-labelledby="sg-title"
        >
          <title id="sg-title">
            Skill graph: {categories.map(([c]) => c).join(", ")}
          </title>

          <defs>
            <radialGradient id="root-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--foreground)" stopOpacity="0.25" />
              <stop offset="70%" stopColor="var(--foreground)" stopOpacity="0.06" />
              <stop offset="100%" stopColor="var(--foreground)" stopOpacity="0" />
            </radialGradient>
          </defs>

          <g transform={`rotate(${rotation})`}>

          {/* Links */}
          <g className="links">
            {graphData.map((cat) => {
              const isOn = effectiveCategory === null || effectiveCategory === cat.name
              const strokeOpacity = isOn ? 0.9 : 0.45
              const strokeWidth = isOn ? 2 : 1.25

              return (
                <g key={`links-${cat.name}`}>
                  <line
                    x1={0}
                    y1={0}
                    x2={cat.cx}
                    y2={cat.cy}
                    stroke={isOn ? cat.color : "currentColor"}
                    strokeOpacity={strokeOpacity}
                    strokeWidth={strokeWidth}
                    className="transition-all duration-300 text-muted-foreground"
                  />
                  {cat.leaves.map((leaf) => {
                    const isLeafOn = hoveredSkill
                      ? hoveredSkill.category === cat.name && hoveredSkill.skill === leaf.label
                      : isOn
                    return (
                      <line
                        key={`link-${cat.name}-${leaf.label}`}
                        x1={cat.cx}
                        y1={cat.cy}
                        x2={leaf.x}
                        y2={leaf.y}
                        stroke={isLeafOn ? cat.color : "currentColor"}
                        strokeOpacity={isLeafOn ? 0.85 : 0.38}
                        strokeWidth={isLeafOn ? 1.8 : 1.1}
                        className="transition-all duration-300 text-muted-foreground"
                      />
                    )
                  })}
                  {cat.subBranches.map((sub) => {
                    const isSubOn = hoveredSkill
                      ? hoveredSkill.category === cat.name &&
                        sub.leaves.some((l) => l.label === hoveredSkill.skill)
                      : isOn
                    return (
                      <g key={`sub-links-${cat.name}-${sub.name}`}>
                        <line
                          x1={cat.cx}
                          y1={cat.cy}
                          x2={sub.sx}
                          y2={sub.sy}
                          stroke={isSubOn ? cat.color : "currentColor"}
                          strokeOpacity={isSubOn ? 0.85 : 0.38}
                          strokeWidth={isSubOn ? 1.8 : 1.1}
                          className="transition-all duration-300 text-muted-foreground"
                        />
                        {sub.leaves.map((leaf) => {
                          const isLeafOn = hoveredSkill
                            ? hoveredSkill.category === cat.name && hoveredSkill.skill === leaf.label
                            : isOn
                          return (
                            <line
                              key={`sub-link-${cat.name}-${sub.name}-${leaf.label}`}
                              x1={sub.sx}
                              y1={sub.sy}
                              x2={leaf.x}
                              y2={leaf.y}
                              stroke={isLeafOn ? cat.color : "currentColor"}
                              strokeOpacity={isLeafOn ? 0.85 : 0.38}
                              strokeWidth={isLeafOn ? 1.8 : 1.1}
                              className="transition-all duration-300 text-muted-foreground"
                            />
                          )
                        })}
                      </g>
                    )
                  })}
                </g>
              )
            })}
          </g>

          {/* Nodes */}
          <g className="nodes">
            {/* Root node */}
            <g className="cursor-pointer" onClick={() => setActiveCategory(null)}>
              <circle r={42} cx={0} cy={0} fill="url(#root-glow)" />
              <circle
                r={33}
                cx={0}
                cy={0}
                fill="none"
                className="stroke-foreground/45"
                strokeWidth={1}
                strokeDasharray="3 4"
              />
              <circle
                r={26}
                cx={0}
                cy={0}
                className="fill-background stroke-foreground"
                strokeWidth={2}
              />
              <circle
                r={22}
                cx={0}
                cy={0}
                fill="none"
                className="stroke-foreground/30"
                strokeWidth={1}
              />
              <text
                textAnchor="middle"
                dy=".35em"
                transform={`rotate(${-rotation})`}
                className="fill-foreground text-[11px] font-bold uppercase tracking-widest"
              >
                {rootLabel}
              </text>
            </g>

            {graphData.map((cat) => {
              const isOn = effectiveCategory === null || effectiveCategory === cat.name
              return (
                <g key={`nodes-${cat.name}`}>
                  {/* Category node */}
                  <circle
                    r={8.5}
                    cx={cat.cx}
                    cy={cat.cy}
                    tabIndex={0}
                    role="button"
                    aria-label={`Show ${cat.name} skills`}
                    onClick={() => handleToggle(cat.name)}
                    onMouseEnter={() => setHoveredCategory(cat.name)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        handleToggle(cat.name)
                      }
                    }}
                    fill={isOn ? cat.color : "hsl(var(--muted-foreground))"}
                    fillOpacity={isOn ? 1 : 0.7}
                    className="cursor-pointer transition-all duration-300 outline-none focus:ring-2"
                  />

                  {/* Leaf nodes */}
                  {cat.leaves.map((leaf) => {
                    const isLeafOn = hoveredSkill
                      ? hoveredSkill.category === cat.name && hoveredSkill.skill === leaf.label
                      : isOn
                    return (
                      <circle
                        key={`node-${cat.name}-${leaf.label}`}
                        r={5}
                        cx={leaf.x}
                        cy={leaf.y}
                        onMouseEnter={() => setHoveredSkill({ category: cat.name, skill: leaf.label })}
                        onMouseLeave={() => setHoveredSkill(null)}
                        fill={isLeafOn ? cat.color : "hsl(var(--muted-foreground))"}
                        fillOpacity={isLeafOn ? 0.95 : 0.65}
                        className="cursor-pointer transition-all duration-300"
                      />
                    )
                  })}
                  {/* Sub-branch nodes & their leaves */}
                  {cat.subBranches.map((sub) => {
                    const isSubOn = hoveredSkill
                      ? hoveredSkill.category === cat.name &&
                        sub.leaves.some((l) => l.label === hoveredSkill.skill)
                      : isOn
                    return (
                      <g key={`sub-nodes-${cat.name}-${sub.name}`}>
                        <circle
                          r={5.5}
                          cx={sub.sx}
                          cy={sub.sy}
                          fill={isSubOn ? cat.color : "hsl(var(--muted-foreground))"}
                          fillOpacity={isSubOn ? 1 : 0.7}
                          className="transition-all duration-300"
                        />
                        {sub.leaves.map((leaf) => {
                          const isLeafOn = hoveredSkill
                            ? hoveredSkill.category === cat.name && hoveredSkill.skill === leaf.label
                            : isOn
                          return (
                            <circle
                              key={`sub-node-${cat.name}-${sub.name}-${leaf.label}`}
                              r={4.5}
                              cx={leaf.x}
                              cy={leaf.y}
                              onMouseEnter={() => setHoveredSkill({ category: cat.name, skill: leaf.label })}
                              onMouseLeave={() => setHoveredSkill(null)}
                              fill={isLeafOn ? cat.color : "hsl(var(--muted-foreground))"}
                              fillOpacity={isLeafOn ? 0.95 : 0.65}
                              className="cursor-pointer transition-all duration-300"
                            />
                          )
                        })}
                      </g>
                    )
                  })}
                </g>
              )
            })}
          </g>

          {/* Labels */}
          <g className="labels">
            {graphData.map((cat) => {
              const isOn = effectiveCategory === null || effectiveCategory === cat.name
              return (
                <g key={`labels-${cat.name}`} className="cursor-pointer">
                  <text
                    x={cat.clx}
                    y={cat.cly}
                    dy=".35em"
                    textAnchor="middle"
                    onMouseEnter={() => setHoveredCategory(cat.name)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    onClick={() => handleToggle(cat.name)}
                    className={`text-[12px] font-semibold uppercase tracking-wider transition-opacity duration-300 ${
                      isOn ? "fill-foreground opacity-100" : "fill-foreground opacity-70"
                    }`}
                  >
                    {cat.name}
                  </text>

                  {cat.leaves.map((leaf) => {
                    const isLeafOn = hoveredSkill
                      ? hoveredSkill.category === cat.name && hoveredSkill.skill === leaf.label
                      : isOn
                    return (
                      <text
                        key={`label-${cat.name}-${leaf.label}`}
                        dy=".33em"
                        transform={`translate(${leaf.x.toFixed(2)},${leaf.y.toFixed(2)}) rotate(${leaf.rotateDeg.toFixed(2)})`}
                        x={leaf.isLeft ? -8 : 8}
                        textAnchor={leaf.isLeft ? "end" : "start"}
                        onMouseEnter={() => setHoveredSkill({ category: cat.name, skill: leaf.label })}
                        onMouseLeave={() => setHoveredSkill(null)}
                        className={`text-[11.5px] font-medium transition-opacity duration-300 ${
                          isLeafOn ? "fill-foreground opacity-100" : "fill-foreground opacity-65"
                        }`}
                      >
                        {leaf.label}
                      </text>
                    )
                  })}
                  {cat.subBranches.map((sub) => {
                    const isSubOn = hoveredSkill
                      ? hoveredSkill.category === cat.name &&
                        sub.leaves.some((l) => l.label === hoveredSkill.skill)
                      : isOn
                    return (
                      <g key={`sub-labels-${cat.name}-${sub.name}`}>
                        <text
                          dy=".33em"
                          transform={`translate(${sub.sx.toFixed(2)},${sub.sy.toFixed(2)}) rotate(${sub.rotateDeg.toFixed(2)})`}
                          x={sub.isLeft ? -9 : 9}
                          textAnchor={sub.isLeft ? "end" : "start"}
                          className={`text-[10.5px] font-semibold uppercase tracking-wider transition-opacity duration-300 ${
                            isSubOn ? "fill-foreground opacity-100" : "fill-foreground opacity-70"
                          }`}
                        >
                          {sub.name}
                        </text>
                        {sub.leaves.map((leaf) => {
                          const isLeafOn = hoveredSkill
                            ? hoveredSkill.category === cat.name && hoveredSkill.skill === leaf.label
                            : isOn
                          return (
                            <text
                              key={`sub-label-${cat.name}-${sub.name}-${leaf.label}`}
                              dy=".33em"
                              transform={`translate(${leaf.x.toFixed(2)},${leaf.y.toFixed(2)}) rotate(${leaf.rotateDeg.toFixed(2)})`}
                              x={leaf.isLeft ? -8 : 8}
                              textAnchor={leaf.isLeft ? "end" : "start"}
                              onMouseEnter={() => setHoveredSkill({ category: cat.name, skill: leaf.label })}
                              onMouseLeave={() => setHoveredSkill(null)}
                              className={`text-[11px] font-medium transition-opacity duration-300 ${
                                isLeafOn ? "fill-foreground opacity-100" : "fill-foreground opacity-65"
                              }`}
                            >
                              {leaf.label}
                            </text>
                          )
                        })}
                      </g>
                    )
                  })}
                </g>
              )
            })}
          </g>
          </g>
        </svg>
      </div>
    </div>
  )
}

