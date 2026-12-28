/** True in the page inside the Windows app (desktop/), which has no address, no tabs and nothing to install. */
export const isDesktop: boolean = typeof __VAULTKEY_DESKTOP__ !== 'undefined' && __VAULTKEY_DESKTOP__

/**
 * Single switch for the temporary-address beta messaging.
 *
 * While the app runs on the free hostname assigned by the static host, it says
 * plainly that the address may change and that testers should use fake data. Set
 * this to `false` only after the final custom domain is live and the old address
 * shows the migration banner (see docs/DOMAIN_MIGRATION.md).
 */
export const isTemporaryAddress = !isDesktop

/** Where the vault lives, in the words of the version someone is using. */
export const HERE = isDesktop ? 'this computer' : 'this browser'

/** Where people report a problem. GitHub Issues is the documented feedback channel. */
export const feedbackUrl = 'https://github.com/kamazaynutdinov0210/Valutkey/issues'

/** The public source repository. Used only for a visible link, never for app requests. */
export const sourceRepoUrl = 'https://github.com/kamazaynutdinov0210/Valutkey'
