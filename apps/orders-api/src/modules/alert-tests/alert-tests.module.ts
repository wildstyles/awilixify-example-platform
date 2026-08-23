import { createModule } from "awilixify";

import { AlertTestsController } from "./alert-tests.controller.js";

export const AlertTestsModule = createModule({
	name: "AlertTestsModule",
	controllers: [AlertTestsController],
});
