import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Card } from '../components/ui/card'
import { Skeleton } from '../components/ui/skeleton'
import { useComposer } from '../store/composer-context'
import { useStudy } from '../store/study-context'

function extractShared(params: URLSearchParams): { title: string; sourceUrl: string } {
  const rawUrl = params.get('url')?.trim() ?? ''
  const rawText = params.get('text')?.trim() ?? ''
  const rawTitle = params.get('title')?.trim() ?? ''

  if (rawUrl) {
    return { title: rawTitle || rawText, sourceUrl: rawUrl }
  }

  const urlMatch = rawText.match(/https?:\/\/\S+/i)
  if (urlMatch) {
    const matchedUrl = urlMatch[0].replace(/[),.;]+$/, '')
    const remainingText = rawText.replace(urlMatch[0], '').trim()
    return {
      title: rawTitle || remainingText,
      sourceUrl: matchedUrl,
    }
  }

  return { title: rawTitle || rawText, sourceUrl: '' }
}

export function SharePage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { status } = useStudy()
  const { openComposer } = useComposer()
  const handled = useRef(false)

  useEffect(() => {
    if (handled.current || status === 'loading') return
    handled.current = true

    const shared = extractShared(params)
    openComposer({
      title: shared.title || undefined,
      sourceUrl: shared.sourceUrl || undefined,
      status: 'up-next',
    })
    navigate('/learning', { replace: true })
  }, [status, params, openComposer, navigate])

  return (
    <div className="mx-auto mt-10 max-w-md">
      <Card className="p-6" aria-busy="true" aria-label="Opening shared link">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="mt-3 h-6 w-52" />
        <Skeleton className="mt-4 h-3 w-full" />
      </Card>
    </div>
  )
}
