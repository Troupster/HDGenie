package hdgenie.patches.homedepot

import app.morphe.patcher.patch.ApkFileType
import app.morphe.patcher.patch.AppTarget
import app.morphe.patcher.patch.Compatibility

internal object Constants {
    const val EXTENSION = "extensions/homedepot.mpe"
    const val ITEM_PAGE = "Lhdgenie/extension/homedepot/ItemPage;"

    /** A page of server-driven components. Its name is kept by the app, so it is not obfuscated. */
    const val SDUI_PAGE = "Lcom/thehomedepot/kmpgraphql/api/model/SDUIComponent\$Page;"

    val HOME_DEPOT = Compatibility(
        name = "The Home Depot",
        packageName = "com.thehomedepot",
        apkFileType = ApkFileType.APKS,
        appIconColor = 0xF96302,
        targets = listOf(
            AppTarget(version = "8.2.8"),
            // The patches use no obfuscated names, so other versions are expected to work.
            AppTarget(version = null, isExperimental = true),
        ),
    )
}
