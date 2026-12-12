const exportService = require('../services/exportService');

async function requestMonthlyExport(req, res, next) {
  try {
    const result = await exportService.requestMonthlyExport(
      req.user.id,
      req.body.month
    );
    return res.status(202).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function getExportStatus(req, res, next) {
  try {
    const result = await exportService.getExportStatus(
      req.user.id,
      req.params.jobId
    );
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function downloadExport(req, res, next) {
  try {
    const { filePath, downloadName } =
      await exportService.getExportDownloadInfo(req.user.id, req.params.jobId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    return res.download(filePath, downloadName, (err) => {
      if (err && !res.headersSent) {
        return next(err);
      }
      return undefined;
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  requestMonthlyExport,
  getExportStatus,
  downloadExport,
};
