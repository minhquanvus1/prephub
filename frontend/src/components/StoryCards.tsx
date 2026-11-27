import type { Story } from '../api/schemas';
import Tilt3D from './Tilt3D';

export function StoryCard({ story }: { story: Story }) {
  return (
    <Tilt3D className="h-full rounded-2xl" max={8}>
      <figure className="card flex h-full flex-col p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-accent to-orange-400 font-display text-lg font-bold text-white">
            {story.name.charAt(0)}
          </span>
          <div className="flex-1">
            <figcaption className="font-semibold">{story.name}</figcaption>
            <div className="text-xs text-ink-soft">Verified GoIELTS learner</div>
          </div>
          {story.score !== null && (
            <div className="text-right">
              <div className="font-display text-2xl font-bold text-accent">{story.examType === 'IELTS' ? story.score.toFixed(1) : story.score}</div>
              <div className="text-[10px] uppercase tracking-wider text-ink-faint">{story.examType}*</div>
            </div>
          )}
        </div>
        <blockquote className="mt-4 flex-1 leading-relaxed">“{story.quote}”</blockquote>
      </figure>
    </Tilt3D>
  );
}

export const STORY_FOOTNOTE = '* Scores are reported by the learners themselves. Stories are published with their permission.';
