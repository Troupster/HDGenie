package hdgenie.patches.homedepot

import app.morphe.patcher.extensions.InstructionExtensions.addInstructions
import app.morphe.patcher.patch.PatchException
import app.morphe.patcher.patch.mutableClassDefByOrNull
import app.morphe.patcher.patch.patch
import hdgenie.patches.homedepot.Constants.EXTENSION
import hdgenie.patches.homedepot.Constants.HOME_DEPOT
import hdgenie.patches.homedepot.Constants.ITEM_PAGE
import hdgenie.patches.homedepot.Constants.SDUI_PAGE

/**
 * The item page is a list of components sent by the server and drawn top to bottom in the order
 * of SDUIComponent.Page.children. The "Product Details" card, which shows the Internet #, Model #
 * and Store SKU #, arrives far down that list.
 *
 * Every page is built by the Page constructor, also when the app copies a page to update one of
 * its components, so the children are reordered there: the details card is moved to the front.
 * Pages without that card (search results, category pages) are left as they are.
 */
@Suppress("unused")
val skuAtTopPatch = patch(
    name = "SKU at top of item page",
    description = "Moves the Product Details card (Internet #, Model # and Store SKU #) " +
        "to the top of each item page.",
) {
    compatibleWith(HOME_DEPOT)

    extendWith(EXTENSION)

    execute {
        val page = mutableClassDefByOrNull(SDUI_PAGE)
            ?: throw PatchException("Home Depot page component class not found")

        // Page(id: String, keyword: String, totalProducts: Int, children: List)
        val constructor = page.methods.singleOrNull { method ->
            method.name == "<init>" && method.parameterTypes.map { it.toString() } ==
                listOf("Ljava/lang/String;", "Ljava/lang/String;", "I", "Ljava/util/List;")
        } ?: throw PatchException("Home Depot page component constructor not found")

        constructor.addInstructions(
            0,
            """
                invoke-static/range { p4 .. p4 }, $ITEM_PAGE->detailsFirst(Ljava/util/List;)Ljava/util/List;
                move-result-object p4
            """.trimIndent(),
        )
    }
}
