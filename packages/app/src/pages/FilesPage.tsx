import { FC } from 'react'
import PageContainer from '~/components/Page/PageContainer'
import {
  OPFSFilesManager,
  type OPFSFile,
  type OPFSFilesManagerDeleteAction,
  type OPFSFilesManagerNotice,
} from '@seedprotocol/react'
import { failureToast, outcomeToast } from '~/helpers/toast'
import './filesManager.css'

/** The package's own test for the Seed database, so the red verb and its warning agree. */
const isSeedDatabase = (path: string) => /(^|\/)db\/seed\.db$/.test(path)

const fileCount = (n: number) => (n === 1 ? '1 file' : `${n} files`)

/**
 * Removing a file from OPFS is what happens (0033). It is red only when the set holds the Seed
 * database, whose drafts exist nowhere else; the dialog's warning says so (principle 10, 0170).
 * Runs once per row on every render, so it stays a scan of paths.
 */
const deleteAction = (files: OPFSFile[]): OPFSFilesManagerDeleteAction => {
  if (files.some((f) => isSeedDatabase(f.path))) {
    // The package appends the file name to a row's accessible name, so the label doesn't repeat it.
    return { label: files.length === 1 ? 'Delete the Seed database' : `Delete ${fileCount(files.length)}`, destructive: true }
  }
  return {
    label: files.length === 1 ? 'Remove from this device' : `Remove ${fileCount(files.length)} from this device`,
    destructive: false,
  }
}

const fileName = (path: string) => path.slice(path.lastIndexOf('/') + 1)

/** The package's results, in the app's toaster and 0159's words. */
const onNotify = (_message: string, _tone: string, notice: OPFSFilesManagerNotice) => {
  switch (notice.kind) {
    case 'delete': {
      const { deleted, failed } = notice
      if (failed.length > 0) {
        const names = failed.map((f) => fileName(f.path)).join(', ')
        failureToast(
          deleted.length > 0
            ? `Couldn’t remove ${names}. ${deleted.length === 1 ? 'The other file was' : `The other ${deleted.length} files were`} removed.`
            : `Couldn’t remove ${names}. Nothing changed.`,
        )
      } else if (deleted.some(isSeedDatabase)) {
        outcomeToast('Deleted the Seed database. Reload the app.')
      } else if (deleted.length > 0) {
        outcomeToast(`Removed ${fileCount(deleted.length)} from this device.`)
      }
      return
    }
    case 'download':
      if (notice.error) failureToast(`Couldn’t download ${fileCount(notice.paths.length)}. Nothing was saved.`)
      else if (notice.fileName) outcomeToast(`Saved ${notice.fileName}.`)
      return
    case 'copy-path':
      if (notice.error) failureToast('Couldn’t copy the path. Select it in the panel instead.')
      else outcomeToast('Path copied.')
      return
  }
}

/** The package owns structure; `filesManager.css` paints it Imprint (0169). */
const FilesPage: FC = () => {
  return (
    <PageContainer>
      <OPFSFilesManager
        theme="light"
        headingLevel={1}
        className="imprint-files"
        classNames={{ dialog: 'imprint-files-dialog' }}
        deleteAction={deleteAction}
        onNotify={onNotify}
      />
    </PageContainer>
  )
}

export default FilesPage
