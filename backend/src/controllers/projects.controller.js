/**
 * controllers/projects.controller.js
 *
 * Handles HTTP for:
 *   GET /api/v1/projects
 *   GET /api/v1/projects/:id
 *
 * Delegates all logic to projects.service.
 */

const { getProjects, getProjectById } = require("../services/projects.service");
const { successResponse } = require("../utils/formatResponse");
const { HTTP_STATUS } = require("../constants");

const projectsController = {
    /**
     * GET /projects
     * Returns all projects enriched with aggregated cost data.
     */
    list(req, res) {
        const projects = getProjects();
        res.status(HTTP_STATUS.OK).json(
            successResponse(projects, { total: projects.length })
        );
    },

    /**
     * GET /projects/:id
     * Returns a single project with cost summary and meeting list.
     */
    getById(req, res) {
        const project = getProjectById(req.params.id);
        res.status(HTTP_STATUS.OK).json(successResponse(project));
    },
};

module.exports = projectsController;
