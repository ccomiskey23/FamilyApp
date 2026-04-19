import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Avatar } from '@/components/ui/avatar'
import { getMemberColor, formatRelativeTime } from '@/lib/utils'
import type { Profile, PersonPage } from '@/lib/types'

export default async function PeoplePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('family_id').eq('id', user.id).single()
  if (!profile?.family_id) redirect('/create-family')

  const [membersRes, pagesRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('family_id', profile.family_id).order('full_name'),
    supabase.from('person_pages').select('user_id, updated_at').in(
      'user_id',
      (await supabase.from('profiles').select('id').eq('family_id', profile.family_id)).data?.map(p => p.id) ?? []
    ),
  ])

  const members = (membersRes.data ?? []) as Profile[]
  const pages = (pagesRes.data ?? []) as Pick<PersonPage, 'user_id' | 'updated_at'>[]
  const pageMap = Object.fromEntries(pages.map(p => [p.user_id, p]))

  return (
    <div>
      <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-4 sticky top-0 z-10">
        <h1 className="text-xl font-bold text-slate-900">People</h1>
      </div>

      <div className="px-4 py-4">
        <div className="flex flex-col gap-2">
          {members.map((member, i) => {
            const color = getMemberColor(i)
            const page = pageMap[member.id]
            return (
              <Link
                key={member.id}
                href={`/people/${member.id}`}
                className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-4 hover:bg-slate-50 active:bg-slate-100 transition-colors"
              >
                <Avatar name={member.full_name} color={color} size="lg" imageUrl={member.avatar_url} />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900">
                    {member.full_name}
                    {member.id === user.id && <span className="ml-2 text-xs font-medium text-slate-400">(you)</span>}
                  </p>
                  <p className="text-sm text-slate-400 mt-0.5">
                    {page ? `Updated ${formatRelativeTime(page.updated_at)}` : 'No info yet'}
                  </p>
                </div>
                <svg className="w-5 h-5 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
