import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import documentsRouter from "./documents";
import collaboratorsRouter from "./collaborators";
import commentsRouter from "./comments";
import versionsRouter from "./versions";
import notificationsRouter from "./notifications";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/users", usersRouter);
router.use("/documents", documentsRouter);
router.use("/documents/:id/collaborators", collaboratorsRouter);
router.use("/documents/:id/comments", commentsRouter);
router.use("/documents/:id/versions", versionsRouter);
router.use("/notifications", notificationsRouter);

export default router;
