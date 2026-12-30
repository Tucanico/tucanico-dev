// 303 makes the browser follow a form post with a GET.
export const redirectTo = (location: string) =>
  new Response(null, { status: 303, headers: { Location: location } });
