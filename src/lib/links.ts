/** True for http(s) and protocol-relative URLs. */
export function isExternalHref(href: string): boolean {
  return /^(https?:)?\/\//.test(href);
}

/** True for links to files (PDF, Office, archives) that should be plain anchors, not client navigations. */
export function isFileHref(href: string): boolean {
  return /\.(pdf|docx?|pptx?|xlsx?|csv|zip)([?#].*)?$/i.test(href);
}
