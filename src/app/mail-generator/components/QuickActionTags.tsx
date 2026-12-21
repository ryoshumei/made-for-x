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
    <div role="group" aria-labelledby={labelId}>
      <p id={labelId} className="mb-1.5 text-sm text-ink-3">
        例から選ぶ
      </p>
      <div className="flex flex-wrap gap-1.5 sm:gap-2">
        {tags.map((tag) => (
          <button
            key={tag.id}
            type="button"
            onClick={() => handleTagClick(tag)}
            disabled={disabled}
            className="chip px-2.5 sm:px-3.5"
          >
            {tag.label}
          </button>
        ))}
      </div>
    </div>
  );
}
