// Only link http(s) URLs: job_url can be typed by hand, so never render e.g. javascript: links.
export const safeUrl = (url: string | null) => (url && /^https?:\/\//i.test(url) ? url : null)
