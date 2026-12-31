import Link from 'next/link'

type Props = {
  label: string
  value: string | number
  icon: React.ReactNode
  iconBg: string
  iconColor: string
  sub?: string
  subUp?: boolean
  href?: string
}

export default function StatCard({ label, value, icon, iconBg, iconColor, sub, subUp, href }: Props) {
  const inner = (
    <div className={`bg-white rounded-2xl border border-neutral-200 p-5 h-full flex flex-col gap-3 ${href ? 'cursor-pointer transition-transform hover:-translate-y-0.5 motion-reduce:transform-none' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-[14px] text-neutral-800 font-medium pt-1">{label}</span>
        <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${iconBg} ${iconColor}`}>{icon}</span>
      </div>
      <span className="text-[30px] font-semibold text-neutral-900 leading-none tracking-tight">{value}</span>
      {sub && (
        <span className={`text-[12.5px] ${subUp === true ? 'text-success font-medium' : subUp === false ? 'text-danger font-medium' : 'text-neutral-500'}`}>
          {sub}
        </span>
      )}
    </div>
  )

  if (href) return <Link href={href} className="no-underline block h-full">{inner}</Link>
  return inner
}
