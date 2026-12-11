import originalDayjs             from 'dayjs'
import relativeTime              from 'dayjs/plugin/relativeTime'


originalDayjs.extend(relativeTime,)

export const dayjs = originalDayjs

export const classNames = ( ...classes: string[] ) => {
  return classes.filter(Boolean,).join(' ',)
}
