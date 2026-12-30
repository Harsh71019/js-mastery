import React from 'react'
import {
  CheckCircle2,
  Clock,
  Globe,
  MapPin,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Edit3,
  Sparkles,
} from 'lucide-react'
import type { Article } from '@/types/article'
import { useProgressStore } from '@/store/useProgressStore'
import { Card } from '@/components/ui/Card'

interface ArticleCardProps {
  article: Article
  onOpenReader?: (article: Article) => void
}

export const ArticleCard: React.FC<ArticleCardProps> = ({ article, onOpenReader }) => {
  const isRead = useProgressStore(state => state.readArticles.includes(article.id))
  const isBookmarked = useProgressStore(state => (state.bookmarkedArticles || []).includes(article.id))
  const userNote = useProgressStore(state => state.articleNotes[article.id])
  const quizScore = useProgressStore(state => state.articleQuizScores[article.id])

  const completeArticle = useProgressStore(state => state.completeArticle)
  const toggleBookmarkArticle = useProgressStore(state => state.toggleBookmarkArticle)

  const handleComplete = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isRead) {
      completeArticle(article.id)
    }
  }

  const handleToggleBookmark = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    toggleBookmarkArticle(article.id)
  }

  const handleCardClick = () => {
    if (onOpenReader) {
      onOpenReader(article)
    }
  }

  const difficultyColors = {
    Intro: 'text-accent-blue border-accent-blue/30 bg-accent-blue/10',
    Intermediate: 'text-accent-amber border-accent-amber/30 bg-accent-amber/10',
    Advanced: 'text-accent-red border-accent-red/30 bg-accent-red/10',
  }

  return (
    <Card
      onClick={handleCardClick}
      className="p-4 sm:p-5 flex flex-col h-full border-white/[0.08] hover:border-accent-purple/40 hover:bg-white/[0.02] transition-all duration-300 relative group/art cursor-pointer"
    >
      <div className="flex justify-between items-start mb-3 gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-bold text-accent-purple uppercase tracking-wider font-geist px-2.5 py-0.5 rounded-full bg-accent-purple/10 border border-accent-purple/25">
            {article.company}
          </span>
          {userNote && (
            <span
              className="text-[9px] font-bold font-geist px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/25 flex items-center gap-1"
              title="Personal notes saved"
            >
              <Edit3 size={10} />
              <span>Notes</span>
            </span>
          )}
          {quizScore && (
            <span
              className="text-[9px] font-bold font-geist px-2 py-0.5 rounded-full bg-accent-green/10 text-accent-green border border-accent-green/25 flex items-center gap-1"
              title="Knowledge Check Passed"
            >
              <Sparkles size={10} />
              <span>{quizScore.score}/{quizScore.total}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className={`text-[9px] px-2.5 py-0.5 rounded-full border font-bold uppercase tracking-wider font-geist ${difficultyColors[article.difficulty]}`}>
            {article.difficulty}
          </span>
          {isRead && (
            <span className="text-accent-green" title="Article Read">
              <CheckCircle2 size={16} />
            </span>
          )}
        </div>
      </div>

      <h3 className="text-base font-bold text-white mb-2 group-hover/art:text-accent-purple transition-colors line-clamp-2 leading-snug tracking-tight">
        {article.title}
      </h3>

      <p className="text-xs text-text-tertiary line-clamp-3 mb-4 flex-grow leading-relaxed">
        {article.summary}
      </p>

      {/* Key Takeaways Preview if available */}
      {article.takeaways && article.takeaways.length > 0 && (
        <div className="mb-4 p-3 rounded-2xl bg-accent-purple/[0.04] border border-accent-purple/20 text-[11px] text-foreground-muted line-clamp-2 leading-relaxed">
          <span className="text-[9px] font-bold text-accent-purple uppercase tracking-wider block font-geist mb-0.5">
            Key Architecture Takeaway:
          </span>
          {article.takeaways[0]}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 mb-4">
        {article.tags.slice(0, 3).map(tag => (
          <span key={tag} className="text-[9px] font-geist font-medium text-foreground-muted px-2.5 py-0.5 rounded-full bg-surface-muted/60 border border-line">
            #{tag}
          </span>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mt-auto pt-3 border-t border-white/5">
        <div className="flex items-center gap-3 text-[11px] font-geist text-text-tertiary">
          <div className="flex items-center gap-1">
            <Clock size={12} className="opacity-70" />
            <span>{article.estimatedReadingTime}m</span>
          </div>
          <div className="flex items-center gap-1">
            {article.region === 'Global' ? <Globe size={12} className="opacity-70" /> : <MapPin size={12} className="opacity-70" />}
            <span>{article.region}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2" onClick={e => e.stopPropagation()}>
          <button
            type="button"
            onClick={handleToggleBookmark}
            className={`active-press grid min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 place-items-center rounded-full border transition-all cursor-pointer ${
              isBookmarked
                ? 'text-accent-purple bg-accent-purple/15 border-accent-purple/35 shadow-sm'
                : 'text-foreground-muted border-transparent hover:text-foreground hover:bg-surface-elevated'
            }`}
            title={isBookmarked ? 'Remove bookmark' : 'Bookmark article'}
          >
            <Bookmark size={14} className={isBookmarked ? 'fill-accent-purple' : ''} />
          </button>

          {!isRead ? (
            <button
              type="button"
              onClick={handleComplete}
              className="active-press text-[10px] font-bold uppercase tracking-wider font-geist text-accent-green hover:bg-accent-green/20 cursor-pointer min-h-11 sm:min-h-0 sm:h-9 px-3.5 rounded-full bg-accent-green/10 border border-accent-green/25 transition-colors"
            >
              Mark Read
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenReader && onOpenReader(article)}
              className="active-press text-[10px] font-bold uppercase tracking-wider font-geist text-accent-purple hover:bg-accent-purple/20 cursor-pointer min-h-11 sm:min-h-0 sm:h-9 px-3.5 rounded-full bg-accent-purple/10 border border-accent-purple/25 transition-colors flex items-center gap-1.5"
            >
              <BookOpen size={11} />
              <span>Read</span>
            </button>
          )}

          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={e => e.stopPropagation()}
            className="grid min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 sm:h-9 sm:w-9 place-items-center rounded-full text-foreground-muted hover:text-foreground hover:bg-surface-elevated transition-colors cursor-pointer"
            title="Open external original blog"
          >
            <ArrowUpRight size={15} />
          </a>
        </div>
      </div>
    </Card>
  )
}
