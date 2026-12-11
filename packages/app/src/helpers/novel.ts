export const isValidUrl = (url: string,) => {
  try {
    new URL(url,)
    return true
  } catch {
    return false
  }
}

export const getUrlFromString = (str: string,) => {
  if (isValidUrl(str,)) {return str}
  try {
    if (str.includes('.',) && !str.includes(' ',)) {
      return new URL(`https://${str}`,).toString()
    }
  } catch {
    return null
  }
}
