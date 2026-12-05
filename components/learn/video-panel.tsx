import { Clapperboard, FileText, PlayCircle, Volume2 } from 'lucide-react'
import { Badge, Card } from '@/components/ui'
import { Markdown } from '@/components/markdown/markdown'

export interface VideoView {
  id: string
  title: string
  source: 'EXTERNAL_EMBED' | 'AI_SCRIPT' | 'AI_AUDIO' | 'AI_RENDERED'
  url: string | null
  youtubeId: string | null
  channel: string | null
  script: string | null
  verifiedAt: Date | null
  transcript: string | null
  subtitlesUrl?: string | null
  durationSeconds?: number | null
}

const LABEL = {
  EXTERNAL_EMBED: { text: 'External video', icon: PlayCircle },
  AI_SCRIPT: { text: 'AI-generated script (no video)', icon: FileText },
  AI_AUDIO: { text: 'AI-generated audio', icon: Volume2 },
  AI_RENDERED: { text: 'AI-generated video · AI voice', icon: Clapperboard },
}

/** Only verified videos are shown. Each one is labelled with exactly what it is. */
export function VideoPanel({ videos }: { videos: VideoView[] }) {
  const shown = videos.filter((v) => v.source === 'AI_SCRIPT' || v.verifiedAt)
  if (!shown.length)
    return (
      <Card className="flex items-start gap-3 border-dashed p-4 text-sm">
        <PlayCircle className="mt-0.5 size-5 shrink-0 text-faint" />
        <div>
          <div className="font-medium">No verified video for this lesson yet</div>
          <p className="mt-1 text-dim">The written lesson below is complete on its own. Video links are only added after an admin has checked that they play and match the lesson — they are never generated automatically. The official documentation links at the end are a good next step.</p>
        </div>
      </Card>
    )
  return (
    <div className="flex flex-col gap-4">
      {shown.map((v) => {
        const L = LABEL[v.source]
        return (
          <Card key={v.id} className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5 text-sm">
              <L.icon className="size-4 text-accent" />
              <span className="font-medium">{v.title}</span>
              <Badge tone={v.source === 'EXTERNAL_EMBED' ? 'neutral' : 'warn'}>{L.text}</Badge>
              {v.durationSeconds ? <span className="text-xs text-faint">{Math.floor(v.durationSeconds / 60)}:{String(v.durationSeconds % 60).padStart(2, '0')}</span> : null}
              {v.channel && v.source === 'EXTERNAL_EMBED' && <span className="text-xs text-faint">by {v.channel}</span>}
            </div>
            {v.source === 'EXTERNAL_EMBED' && v.youtubeId && (
              <div className="aspect-video w-full bg-black">
                <iframe
                  className="size-full"
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtubeId)}`}
                  title={v.title}
                  loading="lazy"
                  allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            )}
            {v.source === 'EXTERNAL_EMBED' && !v.youtubeId && v.url && (
              <div className="p-4 text-sm">
                <a href={v.url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                  Open the video on its original site ↗
                </a>
              </div>
            )}
            {v.source === 'AI_AUDIO' && v.url && <audio controls src={v.url} className="w-full p-3" />}
            {v.source === 'AI_RENDERED' && v.url && (
              <video controls preload="metadata" className="aspect-video w-full bg-black" crossOrigin="anonymous">
                <source src={v.url} type="video/mp4" />
                {v.subtitlesUrl && <track kind="captions" src={v.subtitlesUrl} srcLang="en" label="English" default />}
              </video>
            )}
            {v.source === 'AI_SCRIPT' && v.script && (
              <details className="p-4">
                <summary className="cursor-pointer text-sm text-dim">Read the script</summary>
                <Markdown className="mt-3 text-sm">{v.script}</Markdown>
              </details>
            )}
            {v.transcript && (
              <details className="border-t border-line p-4">
                <summary className="cursor-pointer text-sm text-dim">Transcript</summary>
                <p className="mt-3 text-sm whitespace-pre-wrap text-dim">{v.transcript}</p>
              </details>
            )}
          </Card>
        )
      })}
    </div>
  )
}
