'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { TextArea } from '@/components/ui/input'

export default function EditPersonPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string

  const [about, setAbout] = useState('')
  const [healthNotes, setHealthNotes] = useState('')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user || user.id !== id) {
        router.push(`/people/${id}`)
        return
      }
      const { data } = await supabase.from('person_pages').select('*').eq('user_id', id).single()
      if (data) {
        setAbout(data.about ?? '')
        setHealthNotes(data.health_notes ?? '')
        setNotes(data.notes ?? '')
      }
      setLoading(false)
    }
    load()
  }, [id, router])

  async function handleSave() {
    setSaving(true)
    setError('')
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: profile } = await supabase.from('profiles').select('family_id, full_name').eq('id', user.id).single()

    const { error: upsertError } = await supabase.from('person_pages').upsert({
      user_id: id,
      about: about.trim() || null,
      health_notes: healthNotes.trim() || null,
      notes: notes.trim() || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })

    if (upsertError) {
      setError('Something went wrong. Please try again.')
      setSaving(false)
      return
    }

    if (profile?.family_id) {
      await supabase.from('activity_feed').insert({
        family_id: profile.family_id,
        actor_id: user.id,
        type: 'person_page_updated',
        target_id: id,
        target_type: 'person_page',
        summary: `${profile.full_name} updated their page`,
      })
    }

    router.push(`/people/${id}`)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div>
      <div className="bg-white border-b border-slate-200 px-4 pt-12 pb-4 sticky top-0 z-10 flex items-center gap-3">
        <Link href={`/people/${id}`} className="text-slate-500 hover:text-slate-700 p-1 -ml-1">
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </Link>
        <h1 className="text-xl font-bold text-slate-900 flex-1">Edit your page</h1>
        <Button size="sm" onClick={handleSave} loading={saving}>
          Save
        </Button>
      </div>

      <div className="px-4 py-6 flex flex-col gap-6">
        {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

        <TextArea
          label="About"
          value={about}
          onChange={e => setAbout(e.target.value)}
          placeholder="A little about yourself — hobbies, what you're up to lately, anything you want family to know."
          className="min-h-[120px]"
        />

        <TextArea
          label="Health & Medical"
          value={healthNotes}
          onChange={e => setHealthNotes(e.target.value)}
          placeholder="Medications, allergies, conditions, surgery timelines, or other health info the family should know."
          className="min-h-[120px]"
        />

        <TextArea
          label="Notes"
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="Anything else — preferences, historical notes, things to remember."
          className="min-h-[120px]"
        />

        <p className="text-xs text-slate-400 text-center">Only you can edit this page. All family members can read it.</p>
      </div>
    </div>
  )
}
