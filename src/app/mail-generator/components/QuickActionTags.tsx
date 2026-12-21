'use client';

import { PageContext, QuickActionTag, getTagsByContext } from '@/config/quick-action-tags';

interface QuickActionTagsProps {
  pageContext: PageContext;
  onTagClick: (promptText: string) => void;
  disabled?: boolean;
}

/**
 * QuickActionTags component displays clickable tags that insert preset prompts
 * and tracks click analytics
 */
export default function QuickActionTags({
  pageContext,
  onTagClick,
  disabled = false,
}: QuickActionTagsProps) {
  const tags = getTagsByContext(pageContext);
  const labelId = `quick-tags-${pageContext}`;

  const handleTagClick = async (tag: QuickActionTag) => {
    if (disabled) return;

    // Insert the prompt text into the textarea
    onTagClick(tag.promptText);

    // Track the click asynchronously (fire and forget)
    try {
      await fetch('/api/tag-clicks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tagId: tag.id,
          pageContext,
        }),
      });
    } catch (error) {
      // Silently fail - analytics shouldn't block UX
      console.error('Failed to track tag click:', error);
    }
  };

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
    >
      <span id={labelId} className="shrink-0 pr-1 text-sm text-ink-3">
        <span aria-hidden="true">例</span>
        <span className="sr-only">例から選ぶ</span>
      </span>
      {tags.map((tag) => (
        <button
          key={tag.id}
          type="button"
          onClick={() => handleTagClick(tag)}
          disabled={disabled}
          className="chip shrink-0 px-2.5 sm:px-3.5"
        >
          {tag.label}
        </button>
      ))}
    </div>
  );
}
