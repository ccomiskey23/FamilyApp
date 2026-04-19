import { BottomNav } from '@/components/nav/bottom-nav'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 max-w-lg mx-auto relative">
      <main className="pb-safe">
        {children}
      </main>
      <BottomNav />
    </div>
  )
}
