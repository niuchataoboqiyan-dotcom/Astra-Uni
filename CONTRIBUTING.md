# Contributing · 参与贡献

Open an issue with a minimal, synthetic example before proposing large changes. Use a focused branch. Describe how to reproduce the issue, what changed, and how to roll it back. Include English and Simplified Chinese labels for UI changes.

Run the four tests and platform build in [README](README.md#build). Exercise account migration with temporary fixtures. Never upload real profiles, login files, customer conversations, credentials or local build directories. Use fake providers in CI. For regressions add a failing test before the fix. Submit a pull request against main. Maintainers review the diff and CI before merging.

提交前请使用虚构数据复现，附上改动说明、测试和回滚方法。界面改动请同时提供中英文。请勿上传账号、密钥、对话或用户目录。

Release tags vX.Y.Z build cross-platform previews. vX.Y.Z-windows publishes a stable Windows archive. Only maintainers should create tags after reviewing artifacts and matching the version. Do not tag test branches.
