import { useState, useRef, useEffect } from 'react'
import { undo, redo } from 'prosemirror-history'
import { selectAll } from 'prosemirror-commands'
import type { EditorView } from 'prosemirror-view'
import type { EditorState, Transaction } from 'prosemirror-state'
import { useI18n } from '../i18n'
import { useEditorContext } from '../hooks/EditorContext'

interface MenuBarProps {
  onNewFile: () => void
  onOpenFile: () => void
  onSave: () => void
  onSaveAs: () => void
  onToggleSidebar: () => void
  onAbout: () => void
}

interface MenuItemDef {
  label?: string
  action?: () => void
  separator?: boolean
}

type Command = (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean

export default function MenuBar(props: MenuBarProps) {
  const { t } = useI18n()
  const { editorView } = useEditorContext()
  const [openMenu, setOpenMenu] = useState<number | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpenMenu(null)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const runCmd = (cmd: Command) => {
    const view = editorView.current
    if (view) {
      cmd(view.state, (tr) => view.dispatch(tr))
      view.focus()
    }
    setOpenMenu(null)
  }

  const action = (fn: () => void) => {
    fn()
    setOpenMenu(null)
  }

  const menus: { title: string; items: MenuItemDef[] }[] = [
    {
      title: t('menu.file'),
      items: [
        { label: t('menu.newFile'), action: () => action(props.onNewFile) },
        { label: t('menu.openFile'), action: () => action(props.onOpenFile) },
        { separator: true },
        { label: t('menu.saveFile'), action: () => action(props.onSave) },
        { label: t('menu.saveFileAs'), action: () => action(props.onSaveAs) }
      ]
    },
    {
      title: t('menu.edit'),
      items: [
        { label: t('menu.undo'), action: () => runCmd(undo) },
        { label: t('menu.redo'), action: () => runCmd(redo) },
        { separator: true },
        { label: t('menu.selectAll'), action: () => runCmd(selectAll) }
      ]
    },
    {
      title: t('menu.view'),
      items: [
        { label: t('menu.toggleSidebar'), action: () => action(props.onToggleSidebar) }
      ]
    },
    {
      title: t('menu.help'),
      items: [
        { label: t('menu.about'), action: () => action(props.onAbout) }
      ]
    }
  ]

  return (
    <div className="menubar" ref={ref}>
      {menus.map((menu, i) => (
        <div
          key={menu.title}
          className={`menubar-item${openMenu === i ? ' active' : ''}`}
          onMouseDown={(e) => {
            e.preventDefault()
            setOpenMenu(openMenu === i ? null : i)
          }}
          onMouseEnter={() => {
            if (openMenu !== null && openMenu !== i) setOpenMenu(i)
          }}
        >
          {menu.title}
          {openMenu === i && (
            <div className="menubar-dropdown">
              {menu.items.map((item, j) =>
                item.separator ? (
                  <div key={j} className="menubar-separator" />
                ) : (
                  <button
                    key={j}
                    className="menubar-dropdown-item"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      item.action?.()
                    }}
                  >
                    {item.label}
                  </button>
                )
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
