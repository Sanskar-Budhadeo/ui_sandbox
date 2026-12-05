import React from 'react';
import DOMPurify from 'dompurify';
import { marked } from 'marked';

interface SafeMarkdownProps {
  content: string;
  className?: string;
}

// XSS Protection: Safe HTML rendering component
export const SafeMarkdown: React.FC<SafeMarkdownProps> = ({ content, className = "" }) => {
  const safeHtml = React.useMemo(() => {
    try {
      // First convert markdown to HTML (using synchronous API)
      const htmlContent = (marked.parse(content || '', { async: false }) as string);
      
      // Then sanitize the HTML to prevent XSS attacks
      return DOMPurify.sanitize(typeof htmlContent === 'string' ? htmlContent : content, {
        // Allow common safe HTML tags and attributes
        ALLOWED_TAGS: [
          'p', 'br', 'strong', 'em', 'u', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
          'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'a', 'span', 'div',
          'table', 'thead', 'tbody', 'tr', 'th', 'td'
        ],
        ALLOWED_ATTR: ['href', 'title', 'alt', 'class', 'id', 'target'],
        // Ensure links open in new tabs and don't pass referrer
        ADD_ATTR: ['target', 'rel'],
        FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
        FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button'],
      });
    } catch (error) {
      console.error('Error rendering safe markdown:', error);
      return DOMPurify.sanitize(content); // Fallback to sanitized plain text
    }
  }, [content]);

  return (
    <div 
      className={className}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
};

interface SafeHtmlProps {
  content: string;
  className?: string;
}

// XSS Protection: Safe HTML rendering for already-HTML content
export const SafeHtml: React.FC<SafeHtmlProps> = ({ content, className = "" }) => {
  const safeHtml = React.useMemo(() => {
    return DOMPurify.sanitize(content, {
      ALLOWED_TAGS: [
        'p', 'br', 'strong', 'em', 'u', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'a', 'span', 'div',
        'table', 'thead', 'tbody', 'tr', 'th', 'td'
      ],
      ALLOWED_ATTR: ['href', 'title', 'alt', 'class', 'id', 'target'],
      ADD_ATTR: ['target', 'rel'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
      FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button'],
    });
  }, [content]);

  return (
    <div 
      className={className}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
};