const chokidar = require('chokidar');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

const SCREENSHOTS_DIR = '/home/hexa/Pictures/Screenshots/';
const WL_CLIPBOARD_TYPE = 'text/uri-list';

console.log(`watching: ${SCREENSHOTS_DIR}`);

/**
	Executes a shell command.
	@param {string} command The command to execute.
	@returns {Promise<void>}
*/
function RunCommand(command) {
	return new Promise((resolve, reject) => {
		exec(command, (error, stdout, stderr) => {
			if (error) {
				console.error(`Exec error: ${error.message}`);
				// continue execution instead of rejecting to keep the watcher alive
			}
			if (stderr) {
				// wl-copy might output to stderr even when successful, so we log it
				console.log(`Command stderr: ${stderr.trim()}`);
			}
			resolve();
		});
	});
}

/**
	Finds the newest file in the directory.
	@param {string} dir The directory path.
	@returns {string | null} The full path of the newest file or null.
*/
function GetNewestFile(dir) {
	try {
		const files = fs.readdirSync(dir)
			.map(name => path.join(dir, name))
			.filter(filePath => fs.lstatSync(filePath).isFile())
			.map(filePath => ({
				path: filePath,
				time: fs.statSync(filePath).mtime.getTime()
			}))
			.sort((a, b) => b.time - a.time);

		return files.length > 0 ? files[0].path : null;
	} catch (e) {
		console.error(`Error reading directory: ${e.message}`);
		return null;
	}
}

/**
	Copies the file URI to the clipboard using wl-copy.
	@param {string} filePath The path of the file to copy.
*/
async function CopyFileUri(filePath) {
	const fileUri = `file://${path.normalize(filePath).replace(/\\/g, '/').split('/').map(segment => encodeURIComponent(segment)).join('/')}`;
	const copyCommand = `echo -n "${fileUri}" | wl-copy --type ${WL_CLIPBOARD_TYPE}`;
	const soundCommand = `ffplay ShareX_Resources_TaskCompletedSound.wav -nodisp -autoexit -af "volume=0.2" > /dev/null 2>&1`;

	RunCommand(copyCommand);
	RunCommand(soundCommand);
}

const watcher = chokidar.watch(SCREENSHOTS_DIR, {
	ignored: /(^|[\/\\])\../, // ignore dotfiles
	persistent: true,
	ignoreInitial: true
	// awaitWriteFinish isn't needed as we aren't copying actual file contents
});

watcher.on('add', (filePath) => {
	console.log(`found: ${filePath}`);
	
	const newestFile = GetNewestFile(SCREENSHOTS_DIR);
	
	if (newestFile && newestFile === filePath) {
		CopyFileUri(newestFile);
	} else if (newestFile) {
		CopyFileUri(newestFile);
	}
});

watcher.on('error', (error) => console.error(`Watcher error: ${error}`));