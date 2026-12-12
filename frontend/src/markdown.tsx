import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export function ResultMarkdown({text,language}:{text:string,language:'en'|'ta'}) {
  return <div className="result-markdown" lang={language}>
    <Markdown
      remarkPlugins={[remarkGfm]}
      skipHtml
      disallowedElements={['img','a','input']}
      unwrapDisallowed
      components={{
        h1:({children})=><h4>{children}</h4>,
        h2:({children})=><h4>{children}</h4>,
        h3:({children})=><h4>{children}</h4>,
        table:({children})=><div className="result-table" role="region" aria-label="Result table" tabIndex={0}><table>{children}</table></div>,
      }}
    >{text}</Markdown>
  </div>
}
