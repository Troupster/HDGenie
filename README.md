# HDGenie

Quality-of-life patches for The Home Depot Android app, for use with [Morphe](https://morphe.software).
Not affiliated with or endorsed by The Home Depot or the Morphe project.

### How to use these patches

Click the button below, or manually add this repo url to Morphe Manager: https://github.com/Troupster/HDGenie

<a href="https://morphe.software/add-source?github=Troupster/HDGenie">
  <img src=".github/assets/add-to-morphe.svg" alt="Add to Morphe" height="48">
</a>

## What the patches do

| Patch | What it does |
|---|---|
| SKU at top of item page | Moves the Product Details card (Internet #, Model # and Store SKU #) from the middle of the item page to the top. |

The patch touches none of the app's obfuscated code. The item page is a list of components sent
by the server, and the patch reorders that list where the app builds it
(`SDUIComponent.Page`), so it should keep working across app updates.

It applies to the app's native item page. Item pages the app shows as a web page are not changed.

## 🩹 Patches list

<!-- PATCHES_START -->
> **[v1.0.0](https://github.com/Troupster/HDGenie/releases/tag/v1.0.0)**&nbsp;&nbsp;&middot;&nbsp;&nbsp;`main`&nbsp;&nbsp;&middot;&nbsp;&nbsp;**1 patch** across **1 app**&nbsp;&nbsp;&middot;&nbsp;&nbsp;[Full details](PATCHES.md)

| # | App | Patches | Version | Package |
|---|---|---|---|---|
| 1 | [**The Home Depot**](PATCHES.md#the-home-depot-comthehomedepot) | 1 | `8.2.8` | [`com.thehomedepot`](https://play.google.com/store/apps/details?id=com.thehomedepot) |
<!-- PATCHES_END -->

## Building

JDK 21 and a GitHub token with `read:packages` in `GITHUB_ACTOR` / `GITHUB_TOKEN`:

```sh
./gradlew :patches:buildAndroid
```

The patch file is written to `patches/build/libs/patches-<version>.mpp`. Pushing a `feat:` or
`fix:` commit to `main` builds and publishes a release.

## License

GPLv3, see [LICENSE](LICENSE) and [NOTICE](NOTICE).
