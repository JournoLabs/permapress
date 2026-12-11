import React,{ FC, useEffect, } from 'react'
import { Field, Form, }                          from 'react-final-form'
import { useImportPost, }              from '~/services/importPost/useImportPost'
import { useNavigate, useLocation } from 'react-router';
import PageContainer from '~/components/Page/PageContainer';
import PageHeader from '~/components/Page/PageHeader';
import { buttonVariants } from '~/components/ui/button'
import type { ImportPostFailedStep, } from '~/types/machines'


type FormValues = {
  importUrl: string
}

// What a failed import says, by the step it stopped at. Nothing is created before the last step.
const failureCopy: Record<ImportPostFailedStep, string> = {
  signIn  : 'Sign in to bring in a page. Nothing was saved.',
  fetch   : 'This page couldn’t be fetched. Nothing was saved.',
  extract : 'The page was fetched, but no article was found in it. Nothing was saved.',
  create  : 'The article was read, but the draft couldn’t be created. Nothing was saved.',
}

const PostImportPage: FC = () => {

  const navigate = useNavigate()
  const location = useLocation()

  const pathname = location.pathname

  const { importPost, isLoading, status, failedStep, importedPostId, } = useImportPost()

  useEffect(() => {
    if (importedPostId && pathname === '/posts/import') {
      navigate(`/posts/${importedPostId}/edit`,)
    }
  }, [importedPostId, pathname, navigate,])

  const handleSubmit = ({ importUrl, }: FormValues,): FormValues | void => {
    if (!importUrl) {
      return {
        importUrl : 'Required',
      }
    }

    // The importedPostId effect above opens the editor on success
    void importPost(importUrl,)
  }

  return (
    <PageContainer>
      <PageHeader title="Import Post" description="Import a post from an existing URL" />
      <div
        className={'mt-10 max-w-md'}
      >
      {
        (
          !status ||
          status !== 'success'
        ) && (
          <div className={'max-w-sm'}>
            <p className={'mb-5 text-ink-3'}>Enter the url of a post you wrote elsewhere and click Import</p>
            <Form
              onSubmit={handleSubmit}
              initialValues={{
                importUrl: '',
              }}
            >
              {
                ( {handleSubmit,}, ) => (
                  <form
                    onSubmit={handleSubmit}
                  >
                    <Field
                      name={'importUrl'}
                      required
                    >
                      {
                        ( {input,}, ) => (
                          <input
                            className="imprint-field"
                            {...input}
                          />
                        )
                      }
                    </Field>

                    <button
                      className={buttonVariants({ size: 'verb', className: 'mt-5 mb-8' })}
                      onClick={handleSubmit}
                    >
                      {isLoading ? 'Importing ...' : 'Import'}
                    </button>
                    {
                      status === 'failure' && !isLoading && (
                        <p className={'text-sm text-ink'} role={'status'}>
                          {failureCopy[failedStep ?? 'fetch']}
                        </p>
                      )
                    }
                  </form>
                )
              }
            </Form>
          </div>
        )
      }

      </div>
    </PageContainer>
  )
}

export default PostImportPage
