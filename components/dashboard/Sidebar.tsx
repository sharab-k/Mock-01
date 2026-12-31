'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { X, LogOut } from 'lucide-react'
import type { NavSection, UserInfo } from './types'

type Props = {
  nav: NavSection[]
  user: UserInfo
  open: boolean
  onClose: () => void
}

export default function Sidebar({ nav, user, open, onClose }: Props) {
  const pathname = usePathname()

  return (
    <aside
      className={[
        'glass-sidebar fixed top-3 bottom-3 left-3 w-64 z-30 flex flex-col rounded-3xl',
        'transition-transform duration-300 ease-in-out motion-reduce:transition-none',
        open ? 'translate-x-0' : '-translate-x-[110%]',
        'lg:translate-x-0',
      ].join(' ')}
    >
      {/* Logo */}
      <div className="flex items-center justify-between px-4 h-[4.5rem] shrink-0">
        <Link href="/" className="flex items-center gap-3 no-underline">
          <div className="bg-white rounded-2xl p-1.5 shadow-2 shrink-0">
            <Image
              src="/logos/je-academy-logo-colour.png"
              width={30}
              height={30}
              alt="JE Academy"
            />
          </div>
          <span className="font-semibold text-[17px] text-neutral-900">JE Academy</span>
        </Link>
        <button
          onClick={onClose}
          className="lg:hidden text-neutral-900 transition-colors p-1 rounded-lg"
          aria-label="Close sidebar"
        >
          <X size={18} />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-2 px-3 space-y-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {nav.map((section, si) => (
          <div key={si}>
            {section.title && (
              <p className="px-3 mb-1.5 text-[12px] font-medium text-neutral-700">
                {section.title}
              </p>
            )}
            <div className="space-y-1">
              {section.items.map((item) => {
                const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href + '/'))
                const Icon = item.icon
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={[
                      'flex items-center gap-3 px-3 py-2.5 rounded-2xl text-[14.5px] font-medium no-underline transition-colors',
                      active
                        ? 'bg-white/85 text-ink-700 shadow-2'
                        : 'text-neutral-900 hover:bg-white/55',
                    ].join(' ')}
                  >
                    <Icon size={16} className={active ? 'text-ink-700' : 'text-neutral-700'} strokeWidth={2} />
                    <span className="flex-1 leading-none">{item.label}</span>
                    {(item.badge ?? 0) > 0 && (
                      <span className="bg-danger text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User footer */}
      <div className="border-t border-white/70 p-4 shrink-0">
        <div className="flex items-center gap-2 mb-3">
          <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ background: user.roleColor }} />
          <span className="text-[12px] text-neutral-800 font-medium">{user.roleLabel}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-ink-700 flex items-center justify-center text-[11px] font-bold text-white shrink-0">
            {user.initials}
          </div>
          <div className="flex-1 min-w-0">
            <span className="block text-[13px] font-semibold text-neutral-900 truncate">{user.name}</span>
            <span className="block text-[11.5px] text-neutral-700 truncate">{user.email}</span>
          </div>
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              aria-label="Sign out"
              className="text-neutral-800 hover:text-ink-700 transition-colors p-1 rounded-lg"
            >
              <LogOut size={15} />
            </button>
          </form>
        </div>
      </div>
    </aside>
  )
}
