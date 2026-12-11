import React,{ FC } from "react"
import { Outlet } from "react-router"
import '~/components/Editor/ui/styles/prosemirror.css'


const PostPageLayout: FC = () => {
  return <Outlet />
}

export default PostPageLayout
