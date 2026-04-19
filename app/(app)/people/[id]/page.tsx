import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { Avatar } from '@/components/ui/avatar'
import { getMemberColor, formatRelativeTime } from '@/lib/utils'
import type { Profile, PersonPage } from '@/lib/types'

export default async function PersonPageView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: currentProfile } = await supabase.from('profiles').select('family_id').eq('id', user.id).single()
  if (!currentProfile?.family_id) redirect('/create-family')

  const [memberRes, pageRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', id).eq('family_id', currentProfile.family_id).single(),
    supabase.from('person_pages').select('*').eq('user_id', id).single(),
  ])

  if (!memberRes.data) notFound()
  const member = memberRes.data as Profile
  const page = pageRes.data as PersonPage | null
  const isOwn = id === user.id

  const membersCount = await supabase.from('profiles').select('id', { count: 'exact' }).eq('family_id', currentProfile.family_id).then(r => r.count ?? 0)
  const memberIndex = await supabase.from('profiles').select('id').eq('family_id', currentProfile.family_id).order('full_name').then(r => (r.data ?? []).findIndex(p => p.id === id))
  const color = getMemberColor(memberIndex)

  const hasContent = page && (page.about || page.health_notes || page.notes)

  return (
    <div>
      <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-4 sticky top-0 z-10 flex items-center gap-3">
        <Link href="/people" className="text-slate-500 hover:text-slate-700 p-1 -ml-1">
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </Link>
        <h1 className="text-xl font-bold text-slate-900 flex-1">{member.full_name}</h1>
        {isOwn && (
          <Link href={`/people/${id}/edit`} className="text-sm font-medium text-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-50">
            Edit
          </Link>
        )}
      </div>

      <div className="px-4 py-6">
        {/* Profile header */}
        <div className="flex flex-col items-center mb-8">
          <Avatar name={member.full_name} color={color} size="xl" imageUrl={member.avatar_url} />
          <h2 className="text-xl font-bold text-slate-900 mt-3">{member.full_name}</h2>
          {page?.updated_at && (
            <p className="text-sm text-slate-400 mt-1">Updated {formatRelativeTime(page.updated_at)}</p>
          )}
        </div>

        {!hasContent && (
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-8 text-center">
            <p className="text-slate-400 text-sm">
              {isOwn
                ? 'Add info about yourself so your family can see it.'
                : `${member.full_name.split(' ')[0]} hasn't added any info yet.`}
            </p>
            {isOwn && (
              <Link href={`/people/${id}/edit`} className="mt-3 inline-block text-sm font-medium text-blue-600">
                Add info →
              </Link>
            )}
          </div>
        )}

        {page?.about && (
          <section className="mb-6">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">About</h3>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{page.about}</p>
            </div>
          </section>
        )}

        {page?.health_notes && (
          <section className="mb-6">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Health & Medical</h3>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{page.health_notes}</p>
            </div>
          </section>
        )}

        {page?.notes && (
          <section className="mb-6">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Notes</h3>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{page.notes}</p>
            </div>
          </section>
        )}

        {isOwn && hasContent && (
          <Link
            href={`/people/${id}/edit`}
            className="block w-full text-center py-3 text-sm font-medium text-blue-600 border border-blue-200 rounded-2xl hover:bg-blue-50 mt-2"
          >
            Edit your page
          </Link>
        )}
      </div>
    </div>
  )
}
